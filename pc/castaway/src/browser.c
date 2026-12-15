// Browser port of Johnny Reborn. GPL-3.0-or-later.
#include "browser.h"
#include "mytypes.h"
#include "graphics.h"
#include "resource.h"
#include "story.h"
#include "config.h"

static void *files[2];
static int sizes[2];
static struct TConfig config;
static char calendar[5];
static int hour;
static int delayMs;

void *resourceBuffer(int index, int size) {
    sizes[index]=size;
    return files[index]=malloc(size);
}

FILE *openResource(int index) {
    return fmemopen(files[index], sizes[index], "rb");
}

void setup(int seed, int day, int localHour, int monthDay) {
    config=(struct TConfig){day,1};
    hour=localHour;
    snprintf(calendar,sizeof calendar,"%04d",monthDay);
    srand(seed);
    parseResourceFiles("RESOURCE.MAP");
    graphicsInit();
}

int getDayOfYear(void){ return 1; } // JS tracks elapsed days across sessions
int getHour(void){ return hour; }
char *getMonthAndDay(void){ return calendar; }
void cfgFileRead(struct TConfig *dest){ *dest=config; }
void cfgFileWrite(struct TConfig *src){ config=*src; }

__attribute__((import_module("env"),import_name("frame")))
extern void frame(void *pixels,int delay);
__attribute__((import_module("env"),import_name("sound")))
extern void sound(int id);
void soundPlay(int id){ sound(id); }
void eventsWaitTick(uint16 delay){ delayMs=delay*20; }
void present(void *pixels){ frame(pixels,delayMs); }

SDL_Surface *newSurface(void *pixels,int w,int h) {
    SDL_Surface *s=calloc(1,sizeof *s);
    s->w=w; s->h=h; s->pitch=w*4;
    s->owns=!pixels;
    s->pixels=pixels?pixels:calloc(w*h,4);
    SDL_SetClipRect(s,NULL);
    return s;
}

void SDL_FreeSurface(SDL_Surface *s) {
    if(!s)return;
    if(s->owns)free(s->pixels);
    free(s);
}

static int min(int a,int b){return a<b?a:b;}
static int max(int a,int b){return a>b?a:b;}

void SDL_SetClipRect(SDL_Surface *s,const SDL_Rect *r) {
    s->clip=r?*r:(SDL_Rect){0,0,s->w,s->h};
}

void SDL_FillRect(SDL_Surface *s,const SDL_Rect *r,uint32_t color) {
    SDL_Rect c=s->clip;
    if(!r)r=&c;
    int x0=max(0,max(c.x,r->x)), x1=min(s->w,min(c.x+c.w,r->x+r->w));
    int y0=max(0,max(c.y,r->y)), y1=min(s->h,min(c.y+c.h,r->y+r->h));
    for(int y=y0;y<y1;y++)
        for(int x=x0;x<x1;x++)s->pixels[y*s->w+x]=color;
}

void SDL_BlitSurface(SDL_Surface *src,const SDL_Rect *from,SDL_Surface *dst,const SDL_Rect *to) {
    if(!src)return;
    SDL_Rect r=from?*from:(SDL_Rect){0,0,src->w,src->h};
    SDL_Rect c=dst->clip;
    int dx=to->x-r.x,dy=to->y-r.y;
    int x0=max(max(0,r.x),max(0,c.x)-dx);
    int x1=min(min(src->w,r.x+r.w),min(dst->w,c.x+c.w)-dx);
    int y0=max(max(0,r.y),max(0,c.y)-dy);
    int y1=min(min(src->h,r.y+r.h),min(dst->h,c.y+c.h)-dy);
    if(x0>=x1)return;
    for(int y=y0;y<y1;y++){
        uint32_t *a=src->pixels+y*src->w+x0;
        uint32_t *b=dst->pixels+(y+dy)*dst->w+x0+dx;
        if(!src->key)memcpy(b,a,(x1-x0)*4);
        else for(int x=0;x<x1-x0;x++)if(a[x]!=src->key)b[x]=a[x];
    }
}
