// Browser port of Johnny Reborn. GPL-3.0-or-later.
#pragma once
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

FILE *openResource(int index);
void present(void *pixels);

// Only the software surfaces used by the interpreter are needed.
typedef struct { int x,y,w,h; } SDL_Rect;
typedef struct {
    int w,h,pitch;
    uint32_t *pixels;
    uint32_t key;
    int owns;
    SDL_Rect clip;
} SDL_Surface;
#define SDL_TRUE 1
#define SDL_SWSURFACE 0
#define SDL_LockSurface(s) ((void)0)
#define SDL_UnlockSurface(s) ((void)0)
#define SDL_MapRGB(fmt,r,g,b) (0xff000000u | ((b)<<16) | ((g)<<8) | (r))
#define SDL_CreateRGBSurface(flags,w,h,...) newSurface(NULL,w,h)
#define SDL_CreateRGBSurfaceFrom(buf,w,h,...) newSurface(buf,w,h)
#define SDL_SetColorKey(s,on,c) ((s)->key=(c))
#define SDL_GetClipRect(s,r) (*(r)=(s)->clip)

SDL_Surface *newSurface(void *pixels,int w,int h);
void SDL_FreeSurface(SDL_Surface *s);
void SDL_SetClipRect(SDL_Surface *s,const SDL_Rect *r);
void SDL_FillRect(SDL_Surface *s,const SDL_Rect *r,uint32_t color);
void SDL_BlitSurface(SDL_Surface *src,const SDL_Rect *from,SDL_Surface *dst,const SDL_Rect *to);
