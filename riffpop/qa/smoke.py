"""Loopback-only release rehearsal. Use a new local PostgreSQL cluster on a random loopback port."""
import os
from pathlib import Path
import socket
import secrets
import subprocess as sp
import sys
import tempfile
import time
import urllib.request

root = Path(__file__).resolve().parents[2]
os.chdir(root)
assert (root / "static/riffpop/_files.json").is_file()
assert not (root / "data").exists(), "Run in a clean checkout without legacy data."
pg = Path(os.environ["QA_POSTGRES_BIN"]).resolve()
python = os.environ["QA_PYTHON"]
with tempfile.TemporaryDirectory(prefix="riffpop-db-",dir="/tmp") as name:
    tmp = Path(name)
    database = tmp/"pg"
    with socket.socket() as address:
        address.bind(("127.0.0.1",0))
        db_port = address.getsockname()[1]
    key = secrets.token_hex(24)
    pwfile = tmp / "init"
    pwfile.write_text(key+"\n")
    env = {"PATH":str(pg)+":/usr/bin:/bin", "HOME":name, "PYTHONDONTWRITEBYTECODE":"1",
           "LANG":"C.UTF-8","DATABASE_URL":f"postgresql+asyncpg://postgres:{key}@127.0.0.1:{db_port}/postgres",
           "WEB_CONCURRENCY":"1", "PARTY_ENABLED":"0"}
    def run(*cmd):
        sp.run(cmd, env=env,check=True,stdout=sp.DEVNULL)
    run(pg/"initdb","-D",database,"-U","postgres","--locale=C","--encoding=UTF8","-A","scram-sha-256","--pwfile",pwfile)
    pwfile.unlink()
    try:
        run(pg/"pg_ctl","-D",database,"-l",tmp/"pg.log","-o",
            f"-c listen_addresses=127.0.0.1 -c unix_socket_directories='' -p {db_port} -c shared_buffers=16MB -c max_connections=24 -c dynamic_shared_memory_type=mmap","-w","start")
    except sp.CalledProcessError:
        print((tmp/"pg.log").read_text()[-900:])
        raise
    try:
        run(python,"scripts/db_upgrade.py")
        with socket.socket() as sock:
            sock.bind(("127.0.0.1",0))
            port=str(sock.getsockname()[1])
        url="http://127.0.0.1:"+port
        with (tmp/"boot.log").open("w") as log:
            proc=sp.Popen([python,"-m","uvicorn","main:app","--host","127.0.0.1","--port",port],
                         env=env,stdout=log,stderr=log)
            try:
                read=urllib.request.build_opener(urllib.request.ProxyHandler({})).open
                ready=False
                for _ in range(120):
                    if proc.poll() is not None: break
                    try:
                        if read(url+"/healthz",timeout=2).status==200:
                            ready=True
                            break
                    except OSError: time.sleep(.25)
                log.flush()
                messages=(tmp/"boot.log").read_text()
                assert ready and proc.poll() is None, messages.replace(key,"[test]")[-700:]
                assert not any(x in messages for x in ("seed/migrate failed","Pro backfill failed","Traceback"))
                for route in ("/healthz","/readyz","/games","/play","/imposter","/wheel","/whoami",
                              "/charades","/coverstory","/dethrone","/riffpop","/riffpop/"):
                    assert read(url+route,timeout=10).status==200,route
                print("PostgreSQL boot, health, readiness, hub, seven games and canonical guest route passed",flush=True)
                sp.run([sys.executable,"-B","riffpop/qa/browser.py",port],check=True)
            finally:
                proc.terminate()
                proc.wait(timeout=30)
    finally:
        run(pg/"pg_ctl","-D",database,"-m","fast","-w","stop")
