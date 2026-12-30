#!/usr/bin/env python3
"""Run an article's code the way a reader would: every block, top to bottom, in an empty folder.

usage: run_blocks.py ARTICLE.md [--lang python|sql] [--skip LINE ...] [--seconds 60] [--dir FOLDER]

python  all blocks share one namespace, like a notebook. A block whose first line names a file
        ("# pipeline/load.py") is saved under that name and run on its own, so later blocks
        can import it; "# test_….py" is run with pytest.
sql     all statements share one in-memory DuckDB database; results are printed, so they can
        be compared with the output the article shows

Line numbers are those of the article. The exit code is the number of failed blocks.
Needs whatever the article imports, so run it with a virtual environment that has it.
A failure is a question, not a verdict. "never defined in this article" is usually a real gap;
"set in the block at line N" is the knock-on of an earlier failure. Fragments that show bad
code, or sketch a design around placeholder functions, are meant to fail.
If the article tells readers to bring their own file, make a small one with the awkward
cases in it (a gap, a duplicate, a wrong type), put it in a folder and pass --dir.
Examples that call a made-up server (api.example.com) fail here on purpose: test those
against a small local server instead, or pass --skip with the line of the block.
"""
import argparse
import ast
import os
import re
import signal
import subprocess
import sys
import tempfile
import time
import warnings
from pathlib import Path

NAMES = {"python": ("python", "py"), "sql": ("sql",)}
FILE = re.compile(r"#\s*([\w./-]+\.py)\b")          # a first line that names the file the block belongs in


def blocks(text, lang):
    for m in re.finditer(r"^```(\w+)[^\n]*\n(.*?)^```", text, re.S | re.M):
        if m[1].lower() in NAMES[lang]:
            yield text[:m.start()].count("\n") + 1, m[2]


def names_set_by(code):
    """Every name a block defines: assignments, imports, functions, classes, loop variables."""
    try:
        tree = ast.parse(code)
    except SyntaxError:
        return set()
    names = {n.id for n in ast.walk(tree) if isinstance(n, ast.Name) and isinstance(n.ctx, ast.Store)}
    names |= {n.name for n in ast.walk(tree) if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef))}
    return names | {(a.asname or a.name).split(".")[0] for n in ast.walk(tree)
                    if isinstance(n, (ast.Import, ast.ImportFrom)) for a in n.names}


def explain(error, code, found):
    """Tell a real gap in the article from a knock-on of an earlier failure."""
    missing = re.search(r"name '(\w+)' is not defined", str(error))
    if not missing:
        return ""
    setters = [line for line, other in found if missing[1] in names_set_by(other)]
    if not setters:
        return "  <- never defined in this article"
    return f"  <- {'not imported here; ' if FILE.match(code) else ''}set in the block at line {setters[0]}"


def run_file(path, code, seconds):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(code, encoding="utf-8")
    command = [sys.executable, "-m", "pytest", "-q", str(path)] if path.name.startswith("test_") else [sys.executable, str(path)]
    done = subprocess.run(command, capture_output=True, text=True, timeout=seconds,
                          env={**os.environ, "PYTHONPATH": os.getcwd()})
    last = (done.stdout + done.stderr).strip().split("\n")[-1]
    if done.returncode:
        raise RuntimeError(f"{path}: {last}")
    return [f"saved as {path}" + (f": {last}" if last else "")]


def origin(warning, name):
    """Whose code raised it: the article's, or a library's (which the article can't fix)."""
    library = re.search(r"site-packages[/\\]([^/\\]+)", warning.filename)
    return "in the article" if warning.filename == name else f"inside {library[1]}" if library else warning.filename


def run_python(name, seconds):
    os.environ.setdefault("MPLBACKEND", "Agg")
    shared = {"__name__": "__main__", "__file__": str(Path.cwd() / "article.py")}

    def run(line, code):
        file = FILE.match(code)
        if file:
            return run_file(Path(file[1]), code, seconds)
        with warnings.catch_warnings(record=True) as caught:
            warnings.simplefilter("always")
            exec(compile("\n" * line + code, name, "exec"), shared)
        return sorted({f"warning {origin(w, name)}: {w.category.__name__}: {str(w.message)[:150]}" for w in caught})
    return run


def run_sql(_name, _seconds):
    import duckdb
    con = duckdb.connect()

    def run(_line, code):
        for statement in duckdb.extract_statements(code):
            result = con.execute(statement)
            if result.description and statement.type == duckdb.StatementType.SELECT:
                print("       " + " | ".join(d[0] for d in result.description))
                rows = result.fetchmany(21)
                for row in rows[:20]:
                    print("       " + " | ".join(map(str, row)))
                print("       …" if len(rows) > 20 else f"       ({len(rows)} rows)")
        return []
    return run


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("article", type=Path)
    parser.add_argument("--lang", choices=NAMES, default="python")
    parser.add_argument("--skip", type=int, nargs="*", default=[], help="lines where blocks to skip start")
    parser.add_argument("--seconds", type=int, default=60, help="time limit per block")
    parser.add_argument("--dir", type=Path, help="run here instead of in a new empty folder")
    args = parser.parse_args()
    if not args.article.is_file():
        parser.error(f"no such file: {args.article}")

    found = list(blocks(args.article.read_text(encoding="utf-8"), args.lang))
    folder = args.dir or Path(tempfile.mkdtemp(prefix="article-"))
    os.chdir(folder)
    sys.path.insert(0, str(folder.resolve()))
    print(f"{args.article.name}: {len(found)} {args.lang} blocks, running in {folder}")
    run = {"python": run_python, "sql": run_sql}[args.lang](args.article.name, args.seconds)

    def too_slow(*_):
        raise TimeoutError(f"still running after {args.seconds}s")
    signal.signal(signal.SIGALRM, too_slow)

    failed = 0
    for line, code in found:
        if line in args.skip:
            print(f"{line:5} skipped")
            continue
        started = time.time()
        signal.alarm(args.seconds)
        try:
            notes = run(line, code)
            print(f"{line:5} ok      {time.time() - started:5.1f}s")
            for note in notes:
                print(f"        {note}")
        except (Exception, SystemExit) as error:  # a reader's script stops here; keep going to see every fault
            failed += 1
            where = [f.tb_lineno for f in frames(error) if f.tb_frame.f_code.co_filename == args.article.name]
            print(f"{line:5} FAILED  {time.time() - started:5.1f}s  line {where[-1] if where else line}: "
                  f"{type(error).__name__}: {str(error)[:300]}{explain(error, code, found) if args.lang == 'python' else ''}")
        finally:
            signal.alarm(0)
    print(f"{failed} of {len(found)} blocks failed. Files written: {sorted(p.name for p in folder.iterdir()) or 'none'}")
    sys.exit(min(failed, 100))


def frames(error):
    tb = error.__traceback__
    while tb:
        yield tb
        tb = tb.tb_next


if __name__ == "__main__":
    main()
