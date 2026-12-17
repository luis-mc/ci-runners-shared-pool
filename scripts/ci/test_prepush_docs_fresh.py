"""CRSP699: pre-push refuses stale generated docs."""
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import prepush_docs_fresh as m  # noqa: E402

WORKFLOW = """steps:
      - uses: actions/checkout@abc # v7
        with:
          fetch-depth: 0
      - uses: actions/checkout@abc # v7
        with:
          repository: luis-mc/dev-standards
          ref: db9a623efdfc8d8efb95b3db3af65ab3f26d7ac7
          path: .dev-standards-tools
"""


def _git(root, *a):
    subprocess.run(["git", *a], cwd=root, check=True, capture_output=True)


def _repo(tmp_path, docs_change):
    root = tmp_path / "r"
    (root / "docs").mkdir(parents=True)
    (root / "other.txt").write_text("a")
    (root / "docs" / "a.md").write_text("a")
    for a in (["init", "-q"], ["config", "user.email", "t@t"], ["config", "user.name", "t"], ["add", "."], ["commit", "-qm", "one"]):
        _git(root, *a)
    base = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root, text=True).strip()
    (root / ("docs/a.md" if docs_change else "other.txt")).write_text("b")
    _git(root, "commit", "-qam", "two")
    head = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root, text=True).strip()
    wf = root / ".github/workflows"
    wf.mkdir(parents=True)
    (wf / "dev-standards.yml").write_text(WORKFLOW)
    return root, base, head


def _fake_tools(monkeypatch, changed):
    monkeypatch.setattr(m, "ensure_tools", lambda root, repo, ref: Path("/nonexistent"))
    monkeypatch.setattr(m, "stale_files", lambda root, commit, tools: changed)


def test_pin_read_from_workflow():
    assert m.read_pin(WORKFLOW) == ("luis-mc/dev-standards", "db9a623efdfc8d8efb95b3db3af65ab3f26d7ac7")
    assert m.read_pin("steps: []") is None


def test_docs_untouched_skips(tmp_path, monkeypatch):
    root, base, head = _repo(tmp_path, docs_change=False)
    monkeypatch.setattr(m, "ensure_tools", lambda *a: (_ for _ in ()).throw(AssertionError("must skip")))
    assert m.run(root, head, base) == 0


def test_stale_refuses(tmp_path, monkeypatch, capsys):
    root, base, head = _repo(tmp_path, docs_change=True)
    _fake_tools(monkeypatch, ["docs/llms.txt"])
    assert m.run(root, head, base) == 1
    err = capsys.readouterr().err
    assert "generated docs are stale: run docs_index.py build and commit" in err
    assert "docs/llms.txt" in err


def test_fresh_passes(tmp_path, monkeypatch):
    root, base, head = _repo(tmp_path, docs_change=True)
    _fake_tools(monkeypatch, [])
    assert m.run(root, head, base) == 0


def test_pin_passed_to_checkout(tmp_path, monkeypatch):
    root, base, head = _repo(tmp_path, docs_change=True)
    seen = []
    monkeypatch.setattr(m, "ensure_tools", lambda root, repo, ref: seen.append((repo, ref)) or Path("/x"))
    monkeypatch.setattr(m, "stale_files", lambda *a: [])
    m.run(root, head, base)
    assert seen == [("luis-mc/dev-standards", "db9a623efdfc8d8efb95b3db3af65ab3f26d7ac7")]


def test_fail_open_when_checkout_fails(tmp_path, monkeypatch, capsys):
    root, base, head = _repo(tmp_path, docs_change=True)

    def boom(*a):
        raise subprocess.CalledProcessError(128, "git", stderr="no network")

    monkeypatch.setattr(m, "ensure_tools", boom)
    assert m.run(root, head, base) == 0
    assert "WARNING" in capsys.readouterr().err


def _build_repo_with_tool(tmp_path, build_body):
    """Real repo with a committed LF docs/llms.txt and a fake docs_index.py that runs build_body."""
    root = tmp_path / "w"
    (root / "docs").mkdir(parents=True)
    (root / "docs" / "llms.txt").write_bytes(b"one\ntwo\n")
    for a in (["init", "-q"], ["config", "user.email", "t@t"], ["config", "user.name", "t"],
              ["config", "core.autocrlf", "false"], ["add", "."], ["commit", "-qm", "one"]):
        _git(root, *a)
    head = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root, text=True).strip()
    tools = tmp_path / "tools"
    script = tools / m.INDEX_SCRIPT
    script.parent.mkdir(parents=True)
    script.write_text(
        "import sys, pathlib\nroot = pathlib.Path(sys.argv[sys.argv.index('--root') + 1])\n" + build_body
    )
    return root, head, tools


def test_crlf_only_difference_is_not_stale(tmp_path):
    # Windows: the build writes CRLF while the committed blob is LF (git status says M, content is equal).
    root, head, tools = _build_repo_with_tool(
        tmp_path, "(root / 'docs' / 'llms.txt').write_bytes(b'one\\r\\ntwo\\r\\n')\n"
    )
    assert m.stale_files(str(root), head, tools) == []


def test_real_difference_with_crlf_is_still_stale(tmp_path):
    root, head, tools = _build_repo_with_tool(
        tmp_path, "(root / 'docs' / 'llms.txt').write_bytes(b'one\\r\\nTHREE\\r\\n')\n"
    )
    assert m.stale_files(str(root), head, tools) == ["docs/llms.txt"]


def test_new_generated_file_is_stale(tmp_path):
    root, head, tools = _build_repo_with_tool(
        tmp_path, "(root / 'docs' / 'docs-map.json').write_bytes(b'{}\\r\\n')\n"
    )
    assert m.stale_files(str(root), head, tools) == ["docs/docs-map.json"]
