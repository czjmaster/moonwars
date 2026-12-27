/* THE GROUND OF THE SECTOR MAP (update393, js/mapart.js; art/map_ground_1…3.webp) — the Moon from orbit, made, not
   photographed: a height field (plains of basalt with wrinkles and rilles, highlands, mountains on the shores, craters of every
   size laid down old ones first, a few young ones with rays, boulders), then a low sun in the upper left over it: light, cast
   shadows, the dark in the hollows. paint.c gives it the hand. Seeded: the same numbers, the same country.
     moongen W H SEED out.ppm [mare 0..1] [sun, degrees up] [heights.f32 or -] [mountains] [craters] [big craters] [rilles]
   grounds.sh has the three countries of the game. */
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#include <stdint.h>
static int W,H; static uint32_t S0; static float MS=210,MH=66,CN=1,BIG=1,RL=1;
static inline uint32_t hsh(uint32_t x){x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;x^=x>>16;return x;}
static inline float vn(int x,int y,uint32_t s){return (hsh((uint32_t)x*374761393u+(uint32_t)y*668265263u+s*2147483647u+S0*97u)&0xffffff)/16777215.f;}
static inline float fade(float t){return t*t*t*(t*(t*6-15)+10);}
static inline float gd(int x,int y,uint32_t s,float dx,float dy){float a=vn(x,y,s)*6.2831853f;return cosf(a)*dx+sinf(a)*dy;}
static float noise(float x,float y,uint32_t s){int ix=floorf(x),iy=floorf(y);float dx=x-ix,dy=y-iy,fx=fade(dx),fy=fade(dy);
 float a=gd(ix,iy,s,dx,dy),b=gd(ix+1,iy,s,dx-1,dy),c=gd(ix,iy+1,s,dx,dy-1),d=gd(ix+1,iy+1,s,dx-1,dy-1);float v=a+(b-a)*fx+(c-a)*fy+(a-b-c+d)*fx*fy;v=.5f+v*.72f;return v<0?0:v>1?1:v;}
static float fbm(float x,float y,int o,uint32_t s){float v=0,a=.5,n=0;for(int i=0;i<o;i++){v+=a*noise(x,y,s+i*31);n+=a;a*=.5;float X=x*1.62f-y*1.22f+17.1f;y=x*1.22f+y*1.62f-9.7f;x=X;}return v/n;}
/* the same, on a lattice turned away from the picture's edges: no weave, no level lines */
static float fbmr(float x,float y,int o,uint32_t s){return fbm(x*.819f-y*.574f+31.7f,x*.574f+y*.819f-12.3f,o,s);}
static float ridged(float x,float y,int o,uint32_t s){float v=0,a=.5,n=0,w=1;for(int i=0;i<o;i++){float r=1-fabsf(2*noise(x,y,s+i*53)-1);r*=r;v+=a*r*w;n+=a;w=r<0?0:r>1?1:r;a*=.5;float X=x*1.62f-y*1.22f+5.3f;y=x*1.22f+y*1.62f+3.9f;x=X;}return v/n;}
static inline float ss(float a,float b,float x){float t=(x-a)/(b-a);t=t<0?0:t>1?1:t;return t*t*(3-2*t);}
static uint64_t rs;static float rnd(){rs=rs*6364136223846793005ull+1442695040888963407ull;return ((rs>>33)&0x7fffffff)/2147483648.f;}
static float *h,*alb,*mare;
#define I(x,y) ((size_t)(y)*W+(x))
static void crater(float cx,float cy,float r,float age,int young,uint32_t id){
 /* age 0 new .. 1 worn */
 float R=r*2.7f;int x0=fmaxf(0,cx-R),x1=fminf(W-1,cx+R),y0=fmaxf(0,cy-R),y1=fminf(H-1,cy+R);if(x1<x0||y1<y0)return;
 float c0=0;int n=0;for(int k=0;k<24;k++){float a=k*6.2832f/24;int x=cx+cosf(a)*r,y=cy+sinf(a)*r;if(x<0||y<0||x>=W||y>=H)continue;c0+=h[I(x,y)];n++;}if(n)c0/=n;else c0=h[I((int)fminf(W-1,fmaxf(0,cx)),(int)fminf(H-1,fmaxf(0,cy)))];
 float fresh=1-age,D=r*(r<34?.36f:.36f*powf(34.f/r,.42f))*(.30f+.70f*fresh),rim=r*.105f*(r<60?1:.8f)*(.22f+.78f*fresh);int cplx=r>58;
 for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){float dx=x-cx,dy=y-cy,a=atan2f(dy,dx),d=sqrtf(dx*dx+dy*dy)/r;
  float wob=1+.075f*(noise(cosf(a)*2.1f+id*.37f,sinf(a)*2.1f+id*.11f,900)-.5f)*2+.03f*(noise(cosf(a)*7+id,sinf(a)*7,901)-.5f)*2;d/=wob;if(d>2.7f)continue;
  float *p=&h[I(x,y)];
  if(d<1){float z;if(cplx){float fl=.56f;z=d<fl?-D:-D+(D+rim)*powf((d-fl)/(1-fl),1.25f);/* terraces */float t=(d-fl)/(1-fl);if(t>0)z+=D*.055f*sinf(t*19+3*noise(cosf(a)*3,sinf(a)*3,id))*ss(0,.2f,t)*ss(1,.7f,t)*fresh;
     if(d<.2f&&age<.75f)z+=D*.55f*ss(.2f,.02f,d)*(.6f+.8f*noise(x*.09f,y*.09f,id+7));z+=D*.03f*(noise(x*.05f,y*.05f,id+3)-.5f)*2;}
   else z=-D+(D+rim)*powf(d,2.15f+.5f*fresh);
   float old=.10f+.34f*age;float in=(c0+z)*(1-old)+*p*old,on=*p+z;float t=ss(.55f,1.f,d);*p=in*(1-t)+on*t;
   if(!cplx||d<.56f)alb[I(x,y)]*=1-.05f*fresh;}
  else{float e=rim*powf(d,-3.1f);float rough=.72f+.56f*noise(cosf(a)*9+id,sinf(a)*9+d*2,77);*p+=e*rough;if(fresh>.55f)alb[I(x,y)]*=1+.16f*fresh*ss(2.2f,1.f,d);}
 }
 if(young){float RR=r*(7+4*rnd());int nr=9+(int)(rnd()*9);float ang[24],len[24],wd[24];for(int i=0;i<nr;i++){ang[i]=rnd()*6.2832f;len[i]=.45f+.55f*rnd();wd[i]=.018f+.05f*rnd();}
  int X0=fmaxf(0,cx-RR),X1=fminf(W-1,cx+RR),Y0=fmaxf(0,cy-RR),Y1=fminf(H-1,cy+RR);
  for(int y=Y0;y<=Y1;y++)for(int x=X0;x<=X1;x++){float dx=x-cx,dy=y-cy,d=sqrtf(dx*dx+dy*dy);if(d<r*.9f||d>RR)continue;float a=atan2f(dy,dx),v=0;for(int i=0;i<nr;i++){float q=a-ang[i];q=atan2f(sinf(q),cosf(q));float L=len[i]*RR;if(d>L)continue;float w=wd[i]*(1+1.2f*r/d);float g=expf(-(q*q)/(w*w));v+=g*(1-ss(.35f*L,L,d));}
   float br=.55f+.9f*noise(x*.03f,y*.03f,id+91)*noise(x*.11f,y*.11f,id+92)*1.6f;v=fminf(1,v)*br;alb[I(x,y)]*=1+.42f*v;}}
}
int main(int c,char**v){W=atoi(v[1]);H=atoi(v[2]);S0=atoi(v[3]);rs=S0*7919ull+13;for(int i=0;i<9;i++)rnd();float mq=c>5?atof(v[5]):.45f,el=(c>6?atof(v[6]):22.f)*(float)M_PI/180;if(c>8)MH=atof(v[8]);if(c>9)CN=atof(v[9]);if(c>10)BIG=atof(v[10]);if(c>11)RL=atof(v[11]);
 size_t N=(size_t)W*H;float*cut=calloc(N,4);h=malloc(N*4);alb=malloc(N*4);mare=malloc(N*4);
 /* the lie of the land */
 #pragma omp parallel for schedule(static)
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){float X=x,Y=y;float wx=60*(fbm(X/420,Y/420,3,11)-.5f)*2,wy=60*(fbm(X/420+7,Y/420,3,12)-.5f)*2;
  float lo=fbm((X+wx*1.6f)/880,(Y+wy*1.6f)/760,4,1);float m=ss(mq+.052f,mq-.052f,lo);
  float hi=34*(fbm(X/430,Y/430,4,2)-.5f)*2+11*(fbmr(X/130,Y/130,3,3)-.5f)*2+2.1f*(fbmr(X/38,Y/38,3,4)-.5f)*2+.55f*(fbmr(X/11,Y/11,2,5)-.5f)*2;
  float shore=ss(.0f,.16f,(lo-mq)/.6f)*ss(.36f,.08f,(lo-mq)/.6f);float mt=ridged((X+wx)/MS,(Y+wy)/MS,4,21);hi+=shore*MH*powf(mt,1.5f)*ss(.42f,.62f,fbm(X/520,Y/520,2,23))+16;
  float RX=X+wx*1.5f+22*(fbmr(X/90,Y/90,2,34)-.5f)*2,RY=Y+wy*1.5f+22*(fbmr(X/90+9,Y/90,2,35)-.5f)*2;float wr=ridged((RX*.87f-RY*.49f)/330+3,(RX*.49f+RY*.87f)/230,3,31);float ml=-14+2.6f*(fbmr(X/300,Y/300,3,32)-.5f)*2+5.2f*powf(wr,7)+.42f*(fbmr(X/15,Y/15,3,33)-.5f)*2+.5f*(fbmr(X/52,Y/52,2,36)-.5f)*2;
  h[I(x,y)]=hi*(1-m)+ml*m;mare[I(x,y)]=m;alb[I(x,y)]=(1-.40f*m)*(1+.16f*(fbm(X/260,Y/260,4,41)-.5f)*2+.06f*(fbmr(X/30,Y/30,3,42)-.5f)*2);}
 /* craters, the old ones first */
 float A=W*(float)H/(2000.f*920.f);struct{float r0,r1;int n;float worn;}T[]={{120,210,(int)(1.2f*A*BIG+.6f*BIG),.75f},{62,118,(int)(4*A*BIG),.7f},{34,60,(int)(12*A*CN),.62f},{18,33,(int)(40*A*CN),.6f},{9,17,(int)(100*A*CN),.55f},{4.4f,8.6f,(int)(330*A*CN),.5f},{2.2f,4.2f,(int)(900*A*CN),.45f}};
 int nt=sizeof(T)/sizeof(T[0]);uint32_t id=1;
 for(int pass=0;pass<2;pass++)for(int t=0;t<nt;t++){int n=T[t].n;for(int i=0;i<n;i++){float cx=rnd()*W,cy=rnd()*H,r=T[t].r0+(T[t].r1-T[t].r0)*powf(rnd(),1.7f);float age=rnd();int old=age>1-T[t].worn;float q=rnd();if((pass==0)!=old)continue;
   float m=mare[I((int)fminf(W-1,cx),(int)fminf(H-1,cy))];if(q<m*(old?.86f:.42f))continue;crater(cx,cy,r,old?.55f+.42f*rnd():.05f+.35f*rnd(),0,id++);}}
 /* a few young ones with rays */
 for(int i=0;i<(int)(2.4f*A+.5f);i++)crater(W*(.08f+.84f*rnd()),H*(.1f+.8f*rnd()),20+26*rnd(),.02f,1,id++);
 /* rilles on the plains: sinuous, shallow, narrowing to both ends */
 for(int k=0;k<(int)(3*A*RL+.5f);k++){float x=0,y=0;for(int q=0;q<40;q++){x=W*(.05f+.9f*rnd());y=H*(.05f+.9f*rnd());if(mare[I((int)x,(int)y)]>.8f)break;}float a0=rnd()*6.28f;int L=300+rnd()*620;float wd=2.0f+2.2f*rnd(),ph=rnd()*6;
  for(int i=0;i<L;i++){float t=i/(float)L;float a=a0+.95f*sinf(i*.047f+ph)+.8f*(noise(i*.021f+k*9,k*3.1f,61)-.5f)*2+.9f*(noise(i*.006f+k*5,k*1.7f,62)-.5f)*2;x+=cosf(a)*1.25f;y+=sinf(a)*1.25f;if(x<10||y<10||x>=W-10||y>=H-10)break;if(mare[I((int)x,(int)y)]<.35f)continue;
   float w=wd*(.35f+.65f*ss(0,.25f,t)*ss(1,.7f,t));float dp=3.1f*(.4f+.6f*ss(0,.2f,t)*ss(1,.75f,t));int R=(int)(w*2)+2;for(int yy=-R;yy<=R;yy++)for(int xx=-R;xx<=R;xx++){float d=sqrtf(xx*xx+yy*yy)/w;if(d>2)continue;size_t p=I((int)x+xx,(int)y+yy);float want=dp*(1-ss(.35f,1.9f,d));if(want>cut[p])cut[p]=want;}}}
 for(size_t i=0;i<N;i++)h[i]-=cut[i];
 /* boulders */
 for(int i=0;i<(int)(1500*A);i++){int x=3+rnd()*(W-7),y=3+rnd()*(H-7);float b=1.2f+2.2f*rnd();h[I(x,y)]+=b;h[I(x+1,y)]+=b*.8f;h[I(x,y+1)]+=b*.7f;h[I(x+1,y+1)]+=b*.5f;}
 if(c>7&&v[7][0]!='-'){FILE*f=fopen(v[7],"wb");fwrite(h,4,N,f);fwrite(alb,4,N,f);fwrite(mare,4,N,f);fclose(f);}
 /* the light: the sun low in the upper left */
 float az=(float)M_PI*(-.78f)+0.f;float lx=cosf(az)*cosf(el),ly=sinf(az)*cosf(el),lz=sinf(el),te=tanf(el);
 float *sh=malloc(N*4);float sx=cosf(az),sy=sinf(az);/* unit step towards the sun */
 /* shadow height carried away from the sun, row by row (the sun is above: rows go down) */
 float st=1.f/fabsf(sy);float dxs=sx*st;/* going up one row moves this far in x */
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){float s=-1e9f;if(y>0){float X=x+dxs;if(X>=0&&X<W-1){int ix=X;float f=X-ix;float a=fmaxf(h[I(ix,y-1)],sh[I(ix,y-1)]),b=fmaxf(h[I(ix+1,y-1)],sh[I(ix+1,y-1)]);s=a+(b-a)*f-st*te;}}sh[I(x,y)]=s;}
 /* the wide hollows: a blurred height */
 float *b1=malloc(N*4),*tmp=malloc(N*4);int R=16;
 for(int y=0;y<H;y++){double s=0;for(int x=-R;x<=R;x++)s+=h[I(x<0?0:x>=W?W-1:x,y)];for(int x=0;x<W;x++){tmp[I(x,y)]=s/(2*R+1);int a=x+R+1,b=x-R;s+=h[I(a>=W?W-1:a,y)]-h[I(b<0?0:b,y)];}}
 for(int x=0;x<W;x++){double s=0;for(int y=-R;y<=R;y++)s+=tmp[I(x,y<0?0:y>=H?H-1:y)];for(int y=0;y<H;y++){b1[I(x,y)]=s/(2*R+1);int a=y+R+1,b=y-R;s+=tmp[I(x,a>=H?H-1:a)]-tmp[I(x,b<0?0:b)];}}
 unsigned char*o=malloc(N*3);
 static const int by[16]={0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5};
 #pragma omp parallel for schedule(static)
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){int xm=x?x-1:x,xp=x<W-1?x+1:x,ym=y?y-1:y,yp=y<H-1?y+1:y;float gx=(h[I(xp,y)]-h[I(xm,y)])/(xp-xm),gy=(h[I(x,yp)]-h[I(x,ym)])/(yp-ym);
  float nz=1/sqrtf(1+gx*gx+gy*gy),nx=-gx*nz,ny=-gy*nz;float L=nx*lx+ny*ly+nz*lz;if(L<0)L=0;float flat=lz;
  float lit=1-ss(-.4f,1.6f,sh[I(x,y)]-h[I(x,y)]);float ao=1-ss(0,1,(b1[I(x,y)]-h[I(x,y)])/14.f)*.5f+ss(0,1,(h[I(x,y)]-b1[I(x,y)])/16.f)*.18f;
  float e=L/flat; /* 1 on the level */ e=e<1?powf(e,1.05f):1+1.05f*(1-expf(-(e-1)*.95f));
  float a=alb[I(x,y)];float sun=.415f*e*lit*a;float amb=.052f*ao*(.7f+.5f*nz);
  float r=sun*1.05f+amb*.62f,g=sun*1.005f+amb*.80f,b=sun*.93f+amb*1.28f;
  float gr=(vn(x,y,501)-.5f)*.020f*(.4f+e*lit);r+=gr;g+=gr;b+=gr;
  float q[3]={r,g,b};float d=(by[(y&3)*4+(x&3)]/16.f-.47f);
  for(int k=0;k<3;k++){float z=q[k]<0?0:q[k];z=1-expf(-z*1.72f);z=powf(z,.86f)*1.06f;/* steps, as painted */float n=26;z=floorf(z*n+.5f+d*.75f)/n;z=z<0?0:z>1?1:z;o[I(x,y)*3+k]=z*255+.5f;}}
 FILE*f=fopen(v[4],"wb");fprintf(f,"P6\n%d %d\n255\n",W,H);fwrite(o,3,N,f);fclose(f);return 0;}
