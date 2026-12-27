/* The hand's touch on moongen's picture: gathered into strokes (Kuwahara, eight sectors), a light curve, a tint for the light and
   one for the dark, ink where the dark begins, tones in steps with an ordered dither.
     paint in.ppm out.ppm radius  gamma gain  light r g b  dark r g b  ink steps */
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
static inline float ss(float a,float b,float x){float t=(x-a)/(b-a);t=t<0?0:t>1?1:t;return t*t*(3-2*t);}
int main(int c,char**v){int W,H;FILE*f=fopen(v[1],"rb");if(fscanf(f,"P6 %d %d %*d",&W,&H)!=2)return 1;fgetc(f);size_t N=(size_t)W*H;unsigned char*a=malloc(N*3),*o=malloc(N*3);if(fread(a,1,N*3,f)!=N*3)return 1;fclose(f);
 int R=atoi(v[3]);float ga=atof(v[4]),gn=atof(v[5]);float T[3],S[3];for(int i=0;i<3;i++){T[i]=atof(v[6+i]);S[i]=atof(v[9+i]);}float ink=atof(v[12]),st=atof(v[13]);
 float*L=malloc(N*4),*K=malloc(N*4);for(size_t i=0;i<N;i++)L[i]=(a[i*3]*.3f+a[i*3+1]*.59f+a[i*3+2]*.11f)/255;
 /* eight wedges, each with its mean and its spread; the calm ones speak */
 int n=0;int*ox=malloc(sizeof(int)*4000),*oy=malloc(sizeof(int)*4000),*os=malloc(sizeof(int)*4000);float*ow=malloc(4*4000);
 for(int y=-R;y<=R;y++)for(int x=-R;x<=R;x++){float d=sqrtf(x*x+y*y);if(d>R+.3f)continue;ox[n]=x;oy[n]=y;os[n]=d<.5f?-1:((int)floorf((atan2f(y,x)+M_PI)/(M_PI/4)))&7;ow[n]=expf(-d*d/(.6f*R*R));n++;}
 #pragma omp parallel for schedule(dynamic,8)
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){float m[8]={0},q[8]={0},w[8]={0};for(int i=0;i<n;i++){int X=x+ox[i],Y=y+oy[i];X=X<0?0:X>=W?W-1:X;Y=Y<0?0:Y>=H?H-1:Y;float l=L[(size_t)Y*W+X],g=ow[i];if(os[i]<0){for(int k=0;k<8;k++){m[k]+=l*g;q[k]+=l*l*g;w[k]+=g;}}else{int k=os[i];m[k]+=l*g;q[k]+=l*l*g;w[k]+=g;}}
  float s=0,t=0;for(int k=0;k<8;k++){if(w[k]<=0)continue;float M=m[k]/w[k],V=q[k]/w[k]-M*M;V=V<0?0:V;float g=1/(1+powf(V*2200,3.2f));g+=1e-6f;s+=M*g;t+=g;}K[(size_t)y*W+x]=s/t;}
 static const float by[16]={0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5};
 #pragma omp parallel for schedule(static)
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){int xm=x>1?x-2:0,xp=x<W-2?x+2:W-1,ym=y>1?y-2:0,yp=y<H-2?y+2:H-1;float l=K[(size_t)y*W+x];
  float gx=K[(size_t)y*W+xp]-K[(size_t)y*W+xm],gy=K[(size_t)yp*W+x]-K[(size_t)ym*W+x],g=sqrtf(gx*gx+gy*gy);
  /* on the dark side of an edge, darker; on the light one, a touch of light */
  float av=(K[(size_t)y*W+xp]+K[(size_t)y*W+xm]+K[(size_t)yp*W+x]+K[(size_t)ym*W+x])/4;float side=l-av;float e=ss(.05f,.30f,g);l+=ink*e*(side<0?-1:.55f)*fminf(1,fabsf(side)*14);
  l=l<0?0:l;l=powf(l,ga)*gn;l=l>1?1:l;float d=(by[((y>>1)&3)*4+((x>>1)&3)]/16-.47f);if(st>0){float z=floorf(l*st+.5f+d*.55f)/st;l=z<0?0:z>1?1:z;}
  float k=ss(.0f,.62f,l);for(int i=0;i<3;i++){float C=l*255*(S[i]*(1-k)+T[i]*k)+ (1-ss(0,.10f,l))*S[i]*9;o[((size_t)y*W+x)*3+i]=C<0?0:C>255?255:C+.5f;}}
 f=fopen(v[2],"wb");fprintf(f,"P6\n%d %d\n255\n",W,H);fwrite(o,3,N,f);fclose(f);return 0;}
