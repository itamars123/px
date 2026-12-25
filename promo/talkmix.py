"""Lays the spoken recording on the screen recording, with the app's own music only while the app plays. OUT=<folder> python3 talkmix.py <name...>"""
import json,os,pathlib,subprocess,sys
H=pathlib.Path(__file__).parent;O=pathlib.Path(os.environ.get('OUT','.'));R=json.load(open(H/'talk.json'))
for k in sys.argv[1:]:
    r=R[k];t=.15;at=[]
    for a,b,h in r['cut']:at.append(t-a);t+=b-a+h
    D=round(t,2);T=lambda i,s:at[i]+s;f=[];n=len(at)
    for i,(a,b,h) in enumerate(r['cut']):
        s=int((at[i]+a)*1000);f.append(f"[0:a]atrim={a}:{b},asetpts=PTS-STARTPTS,afade=t=in:d=0.03,afade=t=out:st={b-a-.05}:d=0.05,highpass=f=70,aresample=48000,adelay={s}|{s}[a{i}]")
    f.append(''.join(f'[a{i}]' for i in range(n))+f'amix=inputs={n}:normalize=0,loudnorm=I=-15:TP=-2:LRA=9,aresample=48000,aformat=channel_layouts=stereo,asplit[v][k]')
    M=r['music'];inp=[]
    for j,(tune,i,s,i2,s2) in enumerate(M):
        s0=T(i,s);e=min(D,T(i2,s2)) if i2 is not None else D;inp+=['-f','s16le','-ar','44100','-ac','2','-i',O/f'../day/{tune}.pcm']
        f.append(f"[{j+2}:a]atrim=0:{e-s0},asetpts=PTS-STARTPTS,aresample=48000,volume=0.42,afade=t=out:st={max(0,e-s0-.25)}:d=0.25,adelay={int(s0*1000)}|{int(s0*1000)}[m{j}]")
    f.append(''.join(f'[m{j}]' for j in range(len(M)))+f'amix=inputs={len(M)}:normalize=0,apad=whole_dur={D}[m];[m][k]sidechaincompress=threshold=0.03:ratio=5:attack=20:release=300[d];[v][d]amix=inputs=2:normalize=0:duration=longest,alimiter=limit=0.88,apad=whole_dur={D},atrim=0:{D}[o]')
    subprocess.run(['ffmpeg','-v','error','-y','-i',O/f'{k}.mp3','-i',O/f'{k}.v.mp4',*inp,'-filter_complex',';'.join(f),'-map','1:v','-map','[o]','-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart',O/f'{k}.mp4'],check=True);print(k,D)
