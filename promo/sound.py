"""Places each spoken line at its time and lays the app's own music under it. python3 sound.py times | mix <name...>  (OUT = work folder)"""
import json,os,pathlib,re,subprocess,sys
here=pathlib.Path(__file__).parent;O=pathlib.Path(os.environ.get('OUT','.'));P=json.load(open(here/'plan.json'))
# spoken pieces [start,end] per line in the raw recordings, and when each line starts in the video
CUT=json.load(open(O/'cuts.json'))
if sys.argv[1]=='times':
    T={}
    for k,c in CUT.items():
        at=[];t=.15;caps=[]
        for (a,b),line,extra in zip(c['cut'],P[k]['lines'],c['hold']):
            at.append(round(t,3));caps.append([t,t+b-a,line.rstrip('.').rstrip(',')]);t+=b-a+extra
        T[k]=dict(at=at,caps=caps,dur=round(t,2));print(k,at,T[k]['dur'])
    json.dump(T,open(O/'times.json','w'),ensure_ascii=False)
else:
    T=json.load(open(O/'times.json'))
    for k in sys.argv[2:]:
        t=T[k];f=[];D=t['dur']
        for i,((a,b),s) in enumerate(zip(CUT[k]['cut'],t['at'])):
            f.append(f"[0:a]atrim={max(0,a-.05)}:{b+.1},asetpts=PTS-STARTPTS,highpass=f=70,aresample=48000,adelay={int(s*1000)}|{int(s*1000)}[a{i}]")
        n=len(t['at']);f.append(''.join(f'[a{i}]' for i in range(n))+f'amix=inputs={n}:normalize=0,acompressor=threshold=-20dB:ratio=3:attack=8:release=120,loudnorm=I=-15:TP=-2:LRA=7,aresample=48000,aformat=channel_layouts=stereo,asplit[v][k]')
        f.append(f'[1:a]aresample=48000,volume=0.34,afade=t=out:st={D-.8}:d=0.8[m];[m][k]sidechaincompress=threshold=0.03:ratio=5:attack=15:release=260[d];[v][d]amix=inputs=2:normalize=0:duration=longest,alimiter=limit=0.88,atrim=0:{D},apad=whole_dur={D}[o]')
        subprocess.run(['ffmpeg','-v','error','-y','-i',O/f'{k}.mp3','-f','s16le','-ar','44100','-ac','2','-i',O/f"{P[k]['tune']}.pcm",'-i',O/f'{k}.v.mp4','-filter_complex',';'.join(f),'-map','2:v','-map','[o]','-c:v','copy','-c:a','aac','-b:a','192k','-shortest','-movflags','+faststart',O/f'{k}.mp4'],check=True);print(k,'ok')
