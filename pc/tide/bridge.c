// SameBoy runs one CGB frame per call. The browser owns pacing and playback.
#include "Core/gb.h"

static GB_gameboy_t gb;
static uint8_t rom[32768];
static uint32_t pixels[160 * 144];
static GB_sample_t audio[2048];
static unsigned count;
static const uint8_t boot[] = {
#include "boot.inc"
};

static uint32_t rgb(GB_gameboy_t *gb, uint8_t r, uint8_t g, uint8_t b)
{
    return r | g << 8 | b << 16 | 0xff000000u;
}

static void sample(GB_gameboy_t *gb, GB_sample_t *value)
{
    if (count < sizeof(audio) / sizeof(*audio)) audio[count++] = *value;
}

uint8_t *cartridge(void) { return rom; }
GB_sample_t *samples(void) { return audio; }

uint32_t *start(void)
{
    GB_init(&gb, GB_MODEL_CGB_E);
    GB_load_boot_rom_from_buffer(&gb, boot, sizeof(boot));
    GB_load_rom_from_buffer(&gb, rom, sizeof(rom));
    GB_set_pixels_output(&gb, pixels);
    GB_set_rgb_encode_callback(&gb, rgb);
    GB_set_sample_rate(&gb, 48000);
    GB_apu_set_sample_callback(&gb, sample);
    return pixels;
}

unsigned frame(unsigned keys)
{
    count = 0;
    GB_set_key_mask(&gb, keys);
    GB_run_frame(&gb);
    return count;
}
