"""Sends finished videos to the vidIQ library with the signed links in the session log. python3 up.py uploadId=file ..."""
import json,re,subprocess,sys
def strs(o):
    if isinstance(o,str): yield o
    elif isinstance(o,dict):
        for v in o.values(): yield from strs(v)
    elif isinstance(o,list):
        for v in o: yield from strs(v)
LOG=sys.argv[1];IDS=dict(a.split('=') for a in sys.argv[2:]);U={}
for l in open(LOG):
    if 'vidiq-user-videos' not in l: continue
    for s in strs(json.loads(l)):
        for i in IDS:
            m=re.search(r"https://storage\.googleapis\.com/vidiq-user-videos/[\w-]+/"+i+r"\.mp4[^' \"]*Signature=[^' \"]+",s)
            if m: U[i]=re.sub(r'\\+0([0-7]{3})',lambda q:chr(int(q[1],8)),m[0])
SH='''N=$(stat -c %s "$1"); L=$(curl -sS -m 60 -o /dev/null -D - -X POST -H "x-goog-resumable: start" -H "x-upload-content-type: video/mp4" -H "x-upload-content-length: $N" -H "Content-Length: 0" "$2" | tr -d '\\r' | grep -i '^location:' | sed 's/^[^:]*: *//'); [ -n "$L" ] || { echo "$1 no session"; exit 1; }; curl -sS -m 280 -o /dev/null -w "$1 %{http_code} %{size_upload}\\n" -X PUT -T "$1" "$L"'''
ps=[subprocess.Popen(['bash','-c',SH,'x',IDS[i],u]) for i,u in U.items()];print(len(U));[p.wait() for p in ps]
