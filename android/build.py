"""Build the offline Naqla APK with the standard Android SDK and JDK."""
import base64
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from zipfile import ZipFile

root = Path(__file__).resolve().parents[1]
tools = Path(os.environ['ANDROID_BUILD_TOOLS']).resolve()
platform = str(Path(os.environ['ANDROID_JAR']).resolve())
output = Path(sys.argv[1]).resolve()
key = str(Path(os.environ['NAQLA_KEYSTORE']).resolve())
def run(*args):
    subprocess.run([str(arg) for arg in args], check=True)

with tempfile.TemporaryDirectory() as tmp:
    stage = Path(tmp)
    web = stage/'assets/web'
    web.mkdir(parents=True)
    for name in ('app.js','courses.js','training.js','index.html','data.js','style.css','app.webmanifest','icon.png','icon-512.png','README.md'):
        shutil.copy(root/name, web/name)
    shutil.copytree(root/'pieces', web/'pieces')
    (web/'vendor').mkdir()
    for name in ('chess.js','CHESS-LICENSE','STOCKFISH-LICENSE'):
        shutil.copy(root/'vendor'/name, web/'vendor'/name)
    shutil.copy(root/'data/LICENSE',web/'DATA-LICENSE')
    # Serve the worker and WASM from the same intercepted HTTPS origin.
    for name in ('stockfish.js','stockfish.wasm'):
        shutil.copy(root/'vendor'/name, web/'vendor'/name)
    app = (web/'app.js').read_text()
    (web/'app.js').write_text('\n'.join(line for line in app.splitlines() if "navigator.serviceWorker.register(" not in line))
    res = stage/'res/drawable-nodpi'
    res.mkdir(parents=True)
    shutil.copy(root/'icon-512.png',res/'naqla.png')
    classes = stage/'classes'
    classes.mkdir()
    run('java','-m','jdk.compiler/com.sun.tools.javac.Main','-source','8','-target','8','-bootclasspath',str(tools/'core-lambda-stubs.jar')+os.pathsep+platform,'-d',classes,root/'android/MainActivity.java')
    run(tools/'d8','--min-api','26','--lib',platform,'--output',stage,*classes.rglob('*.class'))
    run(tools/'aapt2','compile','--dir',stage/'res','-o',stage/'res.zip')
    apk = stage/'app.apk'
    run(tools/'aapt2','link','-I',platform,'--manifest',root/'android/AndroidManifest.xml','-A',stage/'assets','-o',apk,stage/'res.zip')
    with ZipFile(apk,'a') as archive:
        archive.write(stage/'classes.dex','classes.dex')
    run(tools/'zipalign','-f','4',apk,stage/'aligned.apk')
    run(tools/'apksigner','sign','--ks',key,'--ks-key-alias','naqla','--ks-pass','env:NAQLA_KEY_PASSWORD','--out',output,stage/'aligned.apk')
    run(tools/'apksigner','verify','--verbose',output)
