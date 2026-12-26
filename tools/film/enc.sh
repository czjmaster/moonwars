O=/home/claude/out/moonwars-trailer.mp4; T=$(ffprobe -v error -show_entries format=duration -of csv=p=0 tv.mp4)
C="-c:v libx264 -preset slow -tune animation -b:v 1040k -passlogfile pt -pix_fmt yuv420p"
ffmpeg -y -v error -i tv.mp4 -t $T -an $C -pass 1 -f mp4 /dev/null && ffmpeg -y -v error -i tv.mp4 -i t.wav -map 0:v -map 1:a -t $T $C -pass 2 -c:a aac -b:a 112k -movflags +faststart new.mp4 && mv new.mp4 $O && echo done > enc.done
