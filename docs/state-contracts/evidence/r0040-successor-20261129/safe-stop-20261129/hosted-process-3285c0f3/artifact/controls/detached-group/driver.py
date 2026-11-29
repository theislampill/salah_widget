import subprocess,sys,time,pathlib,json
browser=subprocess.Popen([sys.executable,"-c",'import signal,subprocess,sys,time,pathlib\nsignal.signal(signal.SIGTERM,signal.SIG_IGN)\ngrandchild=subprocess.Popen([sys.executable,"-c",\'import signal,time; signal.signal(signal.SIGTERM,signal.SIG_IGN); time.sleep(60)\'])\npathlib.Path("grandchild-pid.txt").write_text(str(grandchild.pid))\ntime.sleep(60)'],start_new_session=True)
while not pathlib.Path("grandchild-pid.txt").exists(): time.sleep(.01)
pathlib.Path("lease.json").write_text(json.dumps({"browserPid":browser.pid}))
time.sleep(60)
