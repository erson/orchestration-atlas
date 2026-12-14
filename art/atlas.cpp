// Atlas • The Commons. Geometry in metres, +Y up. Based on study 527's
// orthographic projection, shadow buffers and contact sampler (see LICENSE).
#include "atelier.hpp"
#include "lettering.hpp"
#include <atomic>
#include <fstream>
#include <memory>
#include <stdexcept>
#include <string>
#include <thread>
using std::string;

struct Settings {
  float azimuth = 45, elevation = 30, lightAzimuth = -32, lightElevation = 54;
  float softness = .24f, key = .46f, ambient = .74f, density = 1.f,
        roughness = 1.f;
  int samples = 16, supersampling = 2;
  bool people = true, trees = true, chart = true;
};
struct Paint {
  // sRGB hex and perceptual roughness, from polished (0) to matte (1).
  Ink paper{0xfff6dc, .78f}, ivory{0xfffcf0, .64f}, limestone{0xe6d6b7, .72f},
      sand{0xd2bd97, .84f}, turf{0x94ce85, .89f}, jade{0x119769, .45f},
      forest{0x116251, .64f}, ink{0x193e3a, .58f}, sky{0xa1dedd, .25f},
      canal{0x54c9be, .19f}, glass{0x328c88, .27f}, gold{0xffb93f, .36f},
      rind{0xf38146, .56f}, wood{0xb37144, .78f}, rose{0xeb6651, .59f};
  Ink bars[4] = {
      {0x98df9a, .58f}, {0x53ca83, .49f}, {0x19ae73, .42f}, {0x04815c, .34f}};
};
struct Commons : Model {
  Settings cfg;
  Paint m;
  // Illustration snapshot, 13 December 2026. Terminal, infrastructure, swarms,
  // desktop.
  int counts[4] = {61, 84, 116, 192};
  float activeShare = 438.f / 645;
  void slab(float x, float z, float w, float d, Ink top) {
    box({x, -.44f, z}, {w - .15f, .22f, d - .15f}, m.sand, .09f, 4);
    box({x, -.235f, z}, {w, .29f, d}, m.limestone, .115f, 4);
    box({x, -.07f, z}, {w + .015f, .14f, d + .015f}, top, .067f, 4);
  }
  void pad(float x, float z, float w, float d, Ink col, float h = .11f) {
    box({x, h / 2, z}, {w, h, d}, col, .05f, 3);
  }
  void tree(float x, float z, float h, int variant = 0) {
    if (!cfg.trees)
      return;
    V p{x, .09f, z};
    cyl(p, p + Y * (h * .63f), .052f * h, m.wood, 12);
    Ink leaf[] = {m.jade, Ink(0x61bd68), m.forest, Ink(0xa3d854),
                  Ink(0x31976b)};
    Ink c = leaf[variant % 5];
    if (variant % 3 == 2) {
      for (int i = 0; i < 3; i++) {
        float r = h * (.245f - .041f * i);
        turn(p + Y * ((.25f + i * .171f) * h), Y, c,
             {{0, 0},
              {0, r * .87f},
              {.04f, r},
              {.07f, r},
              {h * .39f, .035f},
              {h * .4f, 0}},
             24);
      }
    } else {
      orb(p + Y * (.69f * h),
          (variant % 2 ? V{.20f, .39f, .20f} : V{.275f, .315f, .275f}) * h, c,
          28);
    }
  }
  void planting(float x, float z, float w, float d, int seed) {
    pad(x, z, w, d, m.turf);
    for (int i = 0; i < int(cfg.density * w * d * 2); i++) {
      float a = sinf(33.7f * i + seed) * (w - .26f) * .47f,
            b = cosf(i * 55.1f + seed) * (d - .26f) * .48f;
      orb({x + a, .145f, z + b}, {.1f, .105f, .1f},
          i % 4 == 0   ? m.ivory
          : i % 4 == 1 ? m.gold
                       : m.jade,
          10);
    }
  }
  void person(float x, float z, Ink coat, float y = 0, int side = 1) {
    if (!cfg.people)
      return;
    V p{x, y, z};
    for (int k : {-1, 1}) {
      cyl(p + V{k * .053f, .015f, k * .045f * side},
          p + Y * .29f + X * (k * .045f), .036f, m.ink, 12);
      cyl(p + V{k * .111f, .31f, -k * .07f * side}, p + V{k * .093f, .443f, 0},
          .031f, coat, 12);
    }
    box(p + Y * .345f, {.204f, .26f, .168f}, coat, .066f, 4);
    orb(p + Y * .556f, {.093f, .105f, .093f}, m.wood, 16);
    orb(p + Y * .611f - Z * .013f, {.103f, .071f, .108f}, m.ink, 16);
  }
  void lamp(float x, float z) {
    V p{x, .02f, z};
    cyl(p, p + Y * .13f, .104f, m.forest);
    cyl(p, p + Y * 1.03f, .036f, m.ink);
    cyl(p + Y * .98f, p + Y * 1.04f, .108f, m.gold);
    orb(p + Y * 1.14f, ONE * .129f, m.ivory);
  }
  void bench(float x, float z) {
    for (float i : {-.4f, .4f})
      box({x + i, .15f, z}, {.075f, .3f, .32f}, m.forest, .025f);
    for (int i = 0; i < 3; i++)
      box({x, .28f, z - .14f + .14f * i}, {1.19f, .08f, .115f}, m.wood, .023f);
    box({x, .435f, z - .18f}, {1.18f, .25f, .07f}, m.wood, .03f);
  }
  void tower(float x, float z) {
    Frame old = f;
    f = f * Frame{{x, 0, z}};
    box({0, 1.29f, 0}, {1.48f, 2.58f, 1.48f}, m.paper, .044f, 3);
    for (float h : {.14f, 1.65f, 2.52f})
      box({0, h, 0}, {1.62f, .12f, 1.62f}, m.limestone, .045f);
    for (int j = 0; j < 2; j++) {
      Frame wall = f;
      f = f * yaw({}, j * PI * .5f);
      box({0, .55f, .752f}, {.54f, 1.05f, .06f}, m.forest, .03f);
      cyl({0, 1.051f, .72f}, {0, 1.051f, .788f}, .27f, m.forest, 36);
      box({0, .434f, .8f}, {.055f, .86f, .04f}, m.jade);
      cyl({0, 2.09f, .735f}, {0, 2.09f, .80f}, .362f, m.forest, 48);
      cyl({0, 2.09f, .797f}, {0, 2.09f, .82f}, .307f, m.ivory, 48);
      cyl({0, 2.09f, .835f}, {-.15f, 2.17f, .835f}, .024f, m.ink);
      cyl({0, 2.09f, .835f}, {.11f, 2.3f, .835f}, .022f, m.ink);
      f = wall;
    }
    box({0, 2.64f, 0}, {1.86f, .13f, 1.86f}, m.forest, .04f);
    for (int i = 0; i < 7; i++) {
      float w = 1.78f - i * .217f;
      box({0, 2.74f + .1f * i, 0}, {w, .145f, w}, m.jade, .052f);
    }
    cyl({0, 3.37f, 0}, {0, 4.29f, 0}, .028f, m.ink);
    orb({0, 4.29f, 0}, ONE * .06f, m.gold);
    box({.35f, 4.06f, 0}, {.7f, .33f, .044f}, m.rind, .02f);
    f = old;
  }
  void shop(float x, float z) {
    Frame old = f;
    f = f * Frame{{x, 0, z}};
    box({0, .75f, 0}, {2.12f, 1.5f, 1.46f}, m.ivory, .045f);
    box({0, 1.5f, 0}, {2.27f, .15f, 1.62f}, m.forest, .047f);
    box({0, 1.62f, 0}, {2.14f, .11f, 1.48f}, m.turf, .04f);
    for (int i = 0; i < 6; i++) {
      box({-.855f + i * .342f, .707f, .744f}, {.306f, 1.1f, .036f}, m.glass,
          .015f);
      box({-.855f + i * .342f, 1.02f, .768f}, {.313f, .035f, .038f}, m.paper);
    }
    for (int i = 0; i < 3; i++)
      box({1.07f, .82f, .404f - .4f * i}, {.06f, .62f, .295f}, m.sky, .03f);
    Frame wall = f;
    f = f * tilt({0, 1.275f, .91f}, .30f);
    for (int i = 0; i < 9; i++) {
      Ink c = i % 2 ? m.ivory : m.rind;
      box({(i - 4) * .239f, 0, 0}, {.24f, .085f, .61f}, c, .022f);
      box({(i - 4) * .239f, -.05f, .29f}, {.24f, .162f, .068f}, c, .033f);
    }
    f = wall;
    for (int i = 0; i < 5; i++)
      orb({i * .37f - .72f, 1.74f, -.37f}, ONE * .18f,
          i % 2 ? m.jade : m.forest, 16);
    f = old;
  }
  // A canal cut through the slab with two banks, tiled promenade and timber
  // footbridge.
  void crossing(float width, float x) {
    box({0, -.29f, 1.3f}, {width - .04f, .34f, 1.85f}, m.canal, .07f);
    for (int i = 0; i < cfg.density * 17; i++) {
      float u = sinf(9.3f * i) * (width * .5f - .46f);
      box({u, -.115f, 1.32f + cosf(i * 4.9f) * .58f},
          {.16f + .16f * (i % 4), .02f, .033f}, m.sky, .01f);
    }
    for (int i = 0; i < 15; i++)
      box({x, .065f, .19f + .16f * i}, {1.13f, .136f, .152f},
          i % 3 ? m.wood : m.sand, .016f);
    for (float k : {-.539f, .539f}) {
      cyl({x + k, .51f, .16f}, {x + k, .51f, 2.44f}, .032f, m.forest, 12);
      for (int j = 0; j < 5; j++)
        cyl({x + k, .025f, .16f + .57f * j}, {x + k, .53f, .16f + .57f * j},
            .028f, m.forest, 12);
    }
    person(x, 1.26f, m.gold, .132f);
  }
  void skyline(float x, float z) {
    // Hardware plinths are scenery. Only the green columns encode the counts.
    Frame old = f;
    f = f * yaw({x, .0f, z}, PI * .25f);
    box({0, .102f, 0}, {4.55f, .204f, 1.43f}, m.limestone, .072f);
    box({0, .207f, 0}, {4.51f, .145f, 1.42f}, m.ivory, .057f);
    for (int i = 0; i < 4; i++) {
      float height = counts[i] * .021f;
      float pos = (i - 1.5f) * 1.05f;
      box({pos, .28f + height / 2, 0}, {.86f, height, .86f}, m.bars[i], .063f,
          4);
      box({pos, .19f, .726f}, {.37f, .075f, .03f}, m.bars[i], .014f);
    }
    f = old;
  }
  void roundel(float x, float z) {
    V p{x, 0, z};
    cyl(p, p + Y * .11f, 1.12f, m.limestone, 80);
    cyl(p + Y * .11f, p + Y * .17f, 1.08f, m.ivory, 80);
    cyl(p + Y * .17f, p + Y * .2f, .72f, m.canal, 80);
    // Split the lip at the exact fraction, independent of tessellation.
    for (int part = 0; part < 2; ++part) {
      float begin = part ? activeShare : 0, end = part ? 1 : activeShare;
      Ink paint = part ? m.gold : m.jade;
      const int steps = 100;
      auto radial = [&](int i) {
        float a = 2 * PI * (begin + (end - begin) * i / steps);
        return V{cosf(a), 0, sinf(a)};
      };
      for (int i = 0; i < steps; i++) {
        V a = radial(i), b = radial(i + 1);
        V u = p + Y * .37f, v = p + Y * .17f;
        quad(vertex(u + a * .71f, Y), vertex(u + b * .71f, Y), vertex(u + b, Y),
             vertex(u + a, Y), paint);
        quad(vertex(v + a, a), vertex(v + b, b), vertex(u + b, b),
             vertex(u + a, a), paint);
        quad(vertex(v + a * .71f, -a), vertex(v + b * .71f, -b),
             vertex(u + b * .71f, -b), vertex(u + a * .71f, -a), paint);
      }
    }
    cyl(p, p + Y * .58f, .09f, m.sky);
    orb(p + Y * .65f, ONE * .166f, m.sky);
  }
  void wide() {
    slab(0, -2.1f, 10.6f, 5.1f, m.paper);
    slab(0, 3.47f, 10.6f, 2.63f, m.paper);
    crossing(10.6f, -.62f);
    planting(-3.9f, -3.74f, 2.5f, 1.55f, 1);
    planting(4.36f, -.6f, 1.44f, 1.73f, 6);
    planting(-3.45f, 4.2f, 3.33f, .89f, 2);
    planting(4.16f, 3.82f, 1.87f, 1.63f, 5);
    for (float x : {-4.78f, -3.94f, -3.08f})
      tree(x, -3.7f, 1.67f + (x + 5) * .33f, x < -4 ? 2 : 3);
    tree(4.6f, -.51f, 2.12f, 2);
    tree(3.92f, -.22f, 1.33f, 3);
    tree(-4.69f, 4.11f, 2.27f, 2);
    tree(-1.99f, 4.16f, 1.22f, 1);
    tree(4.59f, 3.48f, 1.77f, 0);
    tree(3.7f, 4.05f, 1.21f, 3);
    tower(-3.06f, -1.75f);
    shop(-3.1f, 2.98f);
    if (cfg.chart) {
      skyline(1.65f, -2.52f);
      roundel(1.63f, 3.5f);
    }
    bench(-1.31f, -2.6f);
    bench(2.28f, -.49f);
    lamp(-4.74f, .11f);
    lamp(.38f, .02f);
    lamp(-1.34f, 2.72f);
    lamp(3.05f, 2.58f);
    person(-2.32f, -.32f, m.rose);
    person(-1.55f, -.78f, m.glass);
    person(2.49f, .12f, m.jade);
    person(-.06f, 3.44f, m.rose);
    person(2.93f, 3.93f, m.glass);
  }

  void mobile() {
    // Stagger three connected squares along the camera's depth axis.
    slab(-3.25f, -3.25f, 4.35f, 4.35f, m.paper);
    planting(-4.61f, -3.88f, 1.1f, 2.52f, 2);
    tree(-4.6f, -4.5f, 2.08f, 2);
    tree(-4.69f, -3.06f, 1.33f, 1);
    tower(-3.52f, -3.51f);
    lamp(-2.1f, -2.8f);
    bench(-2.49f, -1.72f);
    person(-3.58f, -1.56f, m.gold);
    slab(.58f, .58f, 4.18f, 4.18f, m.paper);
    if (cfg.chart)
      skyline(.31f, .31f);
    tree(2.32f, -1.2f, 1.23f, 3);
    tree(-1.21f, 2.38f, 1.18f, 2);
    person(1.33f, 1.87f, m.rind);
    // Footbridge running diagonally through a narrow channel.
    Frame old = f;
    f = f * yaw({2.3f, 0, 2.3f}, PI * .25f);
    crossing(4.4f, 0);
    f = old;
    slab(5.15f, 5.15f, 4.16f, 4.16f, m.paper);
    if (cfg.chart)
      roundel(5.24f, 5.27f);
    planting(6.49f, 3.92f, 1.18f, 1.34f, 3);
    tree(6.46f, 3.91f, 1.95f, 0);
    tree(3.62f, 6.55f, 1.47f, 2);
    bench(4.46f, 6.71f);
    lamp(6.48f, 6.14f);
    person(5.49f, 6.57f, m.rose);
  }
  // A portable workstation with a route trace, a folded brass stand and
  // separate keycaps. Its local coordinates keep the keyboard aligned.
  void terminal() {
    f = yaw({}, .29f);
    box({0, .10f, -.48f}, {3.6f, .20f, 2.04f}, m.forest, .095f, 5);
    box({0, .26f, -.48f}, {3.34f, .18f, 1.89f}, m.gold, .064f, 4);
    box({0, 1.86f, -.94f}, {3.49f, 2.63f, 1.93f}, m.jade, .30f, 7);
    box({0, 1.87f, -.01f}, {4.1f, 3.15f, 1.39f}, m.ivory, .27f, 8);
    box({0, 1.98f, .64f}, {3.72f, 2.46f, .27f}, m.forest, .13f, 6);
    box({0, 1.98f, .75f}, {3.45f, 2.21f, .175f}, Ink(0x092e29, .22f), .087f, 6);
    const Ink phosphor(0x83f4a6, .35f);
    auto trace = [&](V a, V b, float radius, Ink ink) {
      cyl(a, b, radius, ink, 16);
      orb(a, ONE * radius, ink, 16);
      orb(b, ONE * radius, ink, 16);
    };
    trace({-1.29f, 2.45f, .85f}, {-.80f, 2.05f, .85f}, .097f, phosphor);
    trace({-.80f, 2.05f, .85f}, {-1.29f, 1.65f, .85f}, .097f, phosphor);
    box({-.26f, 1.63f, .85f}, {.53f, .15f, .07f}, m.gold, .03f);
    for (int i = 0; i < 4; i++) {
      float height = counts[i] * .0057f;
      box({.43f + .26f * i, 1.56f + height * .5f, .85f}, {.18f, height, .052f},
          m.bars[i], .025f);
    }
    for (int i = 0; i < 7; i++)
      box({2.048f, 1.05f + .19f * i, 0}, {.022f, .069f, .81f}, m.ink, .01f);
    for (int i = 0; i < 3; i++) {
      V c{1.18f + .20f * i, .565f, .69f};
      cyl(c, c + Z * .05f, .064f, i == 2 ? m.gold : m.jade);
    }
    box({-1.19f, .568f, .693f}, {.87f, .071f, .028f}, m.ink, .013f);
    // A segmented cord starts at the case and bends back to the keyboard.
    V last{1.8f, .13f, -.75f};
    for (int i = 0; i <= 40; i++) {
      float a = PI * i / 40;
      V p{1.78f + 1.1f * sinf(a), .082f, .64f - 1.37f * cosf(a)};
      trace(last, p, .049f, m.forest);
      last = p;
    }
    box({0, .112f, 1.96f}, {3.86f, .22f, 1.38f}, m.jade, .102f, 6);
    for (int row = 0; row < 4; row++)
      for (int col = 0; col < 11; col++) {
        if (row == 3 && col > 1 && col < 9)
          continue;
        Ink key = col == 10 ? m.gold : (col == 0 ? m.turf : m.ivory);
        box({(col - 5) * .33f, .258f, 1.495f + .31f * row},
            {.288f, .122f, .257f}, key, .04f, 4);
      }
    box({0, .258f, 2.425f}, {2.259f, .122f, .257f}, m.ivory, .04f, 4);
    // A tiny survey flag on the case matches the plaza clock tower.
    cyl({1.15f, 3.4f, -.14f}, {1.15f, 4.27f, -.14f}, .032f, m.ink);
    orb({1.15f, 4.27f, -.14f}, ONE * .064f, m.gold);
    box({1.487f, 4.05f, -.14f}, {.65f, .315f, .059f}, m.rind, .029f);
  }
  void mark() {
    // An open counter, a return tile and a separate amber survey point.
    f = yaw({}, .22f);
    box({-1.04f, -.525f, 0}, {1.12f, 3.5f, 1.02f}, m.forest, .116f, 6);
    box({.08f, 1.76f, 0}, {3.31f, 1.04f, 1.02f}, m.jade, .115f, 6);
    box({1.205f, .755f, 0}, {1.06f, 1.02f, 1.02f}, m.bars[1], .105f, 6);
    box({.215f, -.285f, 0}, {1.36f, 1.03f, 1.02f}, m.jade, .114f, 6);
    box({1.355f, -.285f, 0}, {.833f, .86f, .87f}, m.gold, .10f, 6);
  }
};

struct Sun {
  Target buffer;
  Bank taps;
  explicit Sun(Lens l) : buffer(l, true), taps(buffer) {}
};

V direction(float az, float el) {
  const float a = az * PI / 180.f, b = el * PI / 180.f;
  return {sinf(a) * cosf(b), sinf(b), cosf(a) * cosf(b)};
}
template <class F> void parallel(int n, F op) {
  std::atomic<int> next{0};
  vector<std::thread> threads;
  int limit = min({n, 12, int(max(1u, std::thread::hardware_concurrency()))});
  for (int i = 0; i < limit; i++)
    threads.emplace_back([&] {
      for (;;) {
        int j = next++;
        if (j >= n)
          return;
        op(j);
      }
    });
  for (auto &t : threads)
    t.join();
}

// Fit geometry in camera space. All frames are orthographic, including the P.
void render(Commons &scene, string name, int w, int h, float elevation) {
  const Settings &cfg = scene.cfg;
  const int ss = cfg.supersampling;
  Lens eye({}, direction(cfg.azimuth, elevation), w * ss, h * ss, 1.f);
  float lo = 1e5f, hi = -1e5f, top = 1e5f, bottom = -1e5f, radius = 0;
  for (const Face &t : scene.triangles)
    for (V p : {t.a.p, t.b.p, t.c.p}) {
      float x = dot(p, eye.right), y = dot(p, eye.down);
      lo = min(lo, x);
      hi = max(hi, x);
      top = min(top, y);
      bottom = max(bottom, y);
      radius = max(radius, len(p));
    }
  eye.center =
      eye.right * ((lo + hi) * .5f) + eye.down * ((top + bottom) * .5f);
  eye.scale = min(w * ss / (hi - lo), h * ss / (bottom - top)) *
              (name == "mark" ? .92f : .935f);
  Target img(eye);
  img.draw(scene);
  V light = direction(cfg.lightAzimuth, cfg.lightElevation),
    tangent = arbitrary(light), up = cross(light, tangent);
  int maps = cfg.samples, res = clamp(w, 1024, 1856);
  vector<std::unique_ptr<Sun>> lights(maps);
  parallel(maps, [&](int i) {
    float a = i * 2.399963f;
    V d = light + (tangent * cosf(a) + up * sinf(a)) *
                      (cfg.softness * sqrtf((i + .5f) / maps));
    lights[i] = std::make_unique<Sun>(Lens({}, d, res, res, radius * 2.05f));
    lights[i]->buffer.draw<true>(scene);
  });
  Contact contact(eye, .94f);
  vector<unsigned char> pixels(w * h * 4);
  parallel(h, [&](int y) {
    for (int x = 0; x < w; x++) {
      V sum{};
      float alpha = 0;
      for (int sy = y * ss; sy < (y + 1) * ss; sy++)
        for (int sx = x * ss; sx < (x + 1) * ss; sx++) {
          const int i = sy * img.w + sx;
          float depth = img.d[i];
          if (depth == emptyZ)
            continue;
          V n = img.norm[i];
          if (dot(n, eye.dir) < 0)
            n = -n;
          V p = eye.at(sx + .5f, sy + .5f, depth);
          float ao = contact.amount(img, sx, sy, depth, n, 1.f);
          float diffuse = 0, shine = 0;
          float rough = clamp(img.col[i].roughness * cfg.roughness, .04f, 1.f);
          float exponent = 4.f + 2.f / (rough * rough * rough);
          for (auto &sun : lights) {
            V d = sun->buffer.lens.dir;
            float nl = dot(n, d);
            if (nl <= 0)
              continue;
            float vis = 1 - sun->taps.occluded(p, n, .022f, .012f);
            diffuse += vis * nl / maps;
            shine +=
                vis * powf(sat(dot(n, unit(d + eye.dir))), exponent) / maps;
          }
          V bounce = V{.91f, .975f, 1.01f} * (cfg.ambient + .054f * n.y);
          V key = V{1.03f, .973f, .875f} * (cfg.key * diffuse);
          float fresnel = sq(1 - sat(dot(n, eye.dir)));
          V lit = rgb(img.col[i].c) * (bounce + key) +
                  V{255, 242, 207} *
                      ((.42f * shine + .09f * fresnel) * (1 - rough));
          sum = sum + lit * (1 - .77f * ao);
          alpha += 1;
        }
      if (alpha) {
        int j = (y * w + x) * 4;
        for (int c = 0; c < 3; c++)
          pixels[j + c] = static_cast<unsigned char>(
              clamp(.5f + sum[c] / alpha, 0.f, 255.f));
        pixels[j + 3] =
            static_cast<unsigned char>(roundf(255.f * alpha / (ss * ss)));
      }
    }
  });
  std::ofstream file(name + ".rgba", std::ios::binary);
  file.write(reinterpret_cast<char *>(pixels.data()), pixels.size());
  file.close();
  if (!file.good())
    throw std::runtime_error("Cannot write " + name);
}
#include "press.hpp"

int main(int argc, char **argv) {
  if (argc == 2 && string(argv[1]) == "lettering") {
    lettering::draw(false);
    lettering::draw(false, true);
    lettering::draw(true);
    return 0;
  }
  if (argc < 4)
    return 2;
  if (string(argv[1]) == "covers") {
    int w = std::atoi(argv[2]), h = std::atoi(argv[3]);
    if (w < 100 || h < 100 || w > 1600 || h > 900)
      return 2;
    press::renderCovers(w, h);
    return 0;
  }
  Commons scene;
  string name = argv[1];
  auto &s = scene.cfg;
  for (int i = 4; i < argc; i++) {
    string a = argv[i];
    auto eq = a.find('=');
    string key = a.substr(0, eq), value = a.substr(eq + 1);
    if (key == "--green") {
      scene.m.jade.c = std::stoi(value, nullptr, 16);
      continue;
    }
    float v = std::stof(value);
    if (key == "--azimuth")
      s.azimuth = v;
    else if (key == "--elevation")
      s.elevation = v;
    else if (key == "--sun")
      s.lightAzimuth = v;
    else if (key == "--sun-height")
      s.lightElevation = v;
    else if (key == "--softness")
      s.softness = v;
    else if (key == "--key")
      s.key = v;
    else if (key == "--ambient")
      s.ambient = v;
    else if (key == "--roughness")
      s.roughness = v;
    else if (key == "--density")
      s.density = clamp(v, 0.f, 5.f);
    else if (key == "--trees")
      s.trees = v != 0;
    else if (key == "--people")
      s.people = v != 0;
    else if (key == "--chart")
      s.chart = v != 0;
    else if (key == "--samples")
      s.samples = clamp(int(v), 1, 40);
    else if (key == "--ss")
      s.supersampling = clamp(int(v), 1, 4);
    else
      return 2;
  }
  if (name == "terminal")
    scene.terminal();
  else if (name == "plaza")
    scene.wide();
  else if (name == "mobile")
    scene.mobile();
  else if (name == "mark")
    scene.mark();
  else
    return 2;
  int w = std::atoi(argv[2]), h = std::atoi(argv[3]);
  if (w < 8 || h < 8 || w > 4096 || h > 4096)
    return 2;
  render(scene, name, w, h,
         s.elevation + (name == "mobile" ? 9.f
                        : name == "mark" ? -6.f
                                         : 0.f));
}
