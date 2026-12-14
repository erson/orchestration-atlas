// Original Atlas field-guide plates. Local object coordinates use +Y up.
// The 3D geometry and the printing pass are independent of the web palette.
#pragma once
namespace press {
const Ink paper(0xfffdf3), dark(0x101010), gray(0xbebebe), metal(0xe7e7e7);
struct Plate : Commons {
  float az = 22, el = 17;
  void stroke(V a, V b, float r, Ink color = dark) {
    cyl(a, b, r, color, 12);
    orb(a, ONE * r, color, 12);
    orb(b, ONE * r, color, 12);
  }
  void arc(V p, float r, float start, float span, float thickness,
           Ink ink = dark) {
    for (int j = 0; j < 28; j++) {
      auto pt = [&](int i) {
        float a = start + i * span / 28;
        return p + V{cosf(a) * r, sinf(a) * r, 0};
      };
      stroke(pt(j), pt(j + 1), thickness, ink);
    }
  }
  void screen(V p, float w, float h) {
    box(p, {w, h, .19f}, paper, .088f, 4);
    box(p + Y * (h * .5f - .52f) + Z * .1f, {w - .09f, .055f, .018f}, dark);
    for (int i = 0; i < 3; i++) {
      V c = p + V{.26f + i * .27f - w * .5f, h * .5f - .27f, .1f};
      cyl(c, c + Z * .04f, .083f, dark, 24);
    }
  }
  void windows() {
    el = 10;
    az = -16;
    for (int i = 0; i < 3; i++)
      screen({(i - 1) * 1.05f, 1.5f - i * .54f, i * .56f}, 4.18f, 2.8f);
    // A histogram and a pointer on the foremost pane.
    float bars[] = {.36f, .79f, .51f, 1.24f, .88f};
    for (int i = 0; i < 5; i++)
      box({-.5f + i * .399f, -.61f + bars[i] / 2, 1.235f},
          {.26f, bars[i], .05f}, i == 3 ? dark : gray);
    stroke({-.78f, -.65f, 1.25f}, {1.4f, -.65f, 1.25f}, .03f);
    V p{1.57f, .79f, 1.39f};
    V v[] = {p,
             p + V{.3f, -1.72f, 0},
             p + V{.64f, -1.28f, 0},
             p + V{1.14f, -1.91f, 0},
             p + V{1.49f, -1.66f, 0},
             p + V{.98f, -1.05f, 0},
             p + V{1.62f, -.96f, 0}};
    quad(vertex(v[0], Z), vertex(v[1], Z), vertex(v[2], Z), vertex(v[5], Z),
         paper);
    quad(vertex(v[2], Z), vertex(v[3], Z), vertex(v[4], Z), vertex(v[5], Z),
         paper);
    quad(vertex(v[0], Z), vertex(v[5], Z), vertex(v[6], Z), vertex(v[0], Z),
         paper);
    for (int i = 0; i < 7; i++)
      stroke(v[i], v[(i + 1) % 7], .06f);
  }
  void bot(V position, float angle, float scale, bool eyesClosed = false) {
    Frame old = f;
    f = f * yaw(position, angle) * Frame{{}, X * scale, Y * scale, Z * scale};
    for (int d : {-1, 1}) {
      box({d * .43f, .18f, .11f}, {.63f, .37f, .91f}, dark, .16f, 4);
      cyl({d * .43f, .3f, 0}, {d * .43f, .78f, 0}, .16f, gray);
      V elbow{1.31f * d, 1.04f, 0};
      stroke({.85f * d, 1.48f, 0}, elbow, .126f, gray);
      orb(elbow, {.18f, .18f, .18f}, dark, 16);
      V hand{d * 1.58f, d == 1 ? 1.74f : .76f, .32f};
      stroke(elbow, hand, .115f, metal);
      arc(hand, .154f, d == 1 ? 2.f : -.5f, 4.1f, .068f);
    }
    box({0, 1.25f, 0}, {1.85f, 1.33f, 1.26f}, paper, .2f, 4);
    box({0, 1.24f, .64f}, {1.24f, .62f, .1f}, dark, .05f);
    for (int i = 0; i < 4; i++)
      box({-.39f + i * .26f, 1.09f + .04f * i, .707f},
          {.14f, .14f + .08f * i, .05f}, paper);
    cyl({0, 1.85f, 0}, {0, 2.12f, 0}, .32f, dark);
    box({0, 2.67f, 0}, {2.23f, 1.4f, 1.39f}, paper, .37f, 7);
    box({0, 2.67f, .625f}, {1.86f, .978f, .24f}, dark, .119f, 5);
    for (int d : {-1, 1}) {
      cyl({d * 1.08f, 2.64f, 0}, {d * 1.26f, 2.64f, 0}, .31f, gray);
      if (eyesClosed)
        arc({.387f * d, 2.69f, .77f}, .157f, PI, PI, .047f, paper);
      else
        orb({.39f * d, 2.72f, .76f}, {.118f, .185f, .045f}, paper, 18);
    }
    stroke({0, 3.33f, 0}, {0, 3.81f, 0}, .046f);
    orb({0, 3.84f, 0}, ONE * .144f, dark, 16);
    f = old;
  }
  void swarm() {
    az = 0;
    el = 10;
    bot({-2.23f, 0, -1}, .38f, .683f);
    bot({2.23f, 0, -1}, -.38f, .683f);
    bot({0, 0, 1.08f}, -.13f, 1);
    for (int d : {-1, 1})
      for (int i = 0; i < 11; i++) {
        float k = i / 10.f;
        orb({d * (.37f + 1.81f * k), 3.75f + sin(k * PI) * .31f - .8f * k, -1},
            ONE * .05f, dark, 10);
      }
  }
  void conveyor() {
    az = 20;
    el = 31;
    for (int i = 0; i < 58; i++) {
      float a = 2 * PI * i / 58;
      V p{3 * cosf(a), .45f, 2.05f * sinf(a)};
      Frame old = f;
      f = f * yaw(p, -atan2f(3 * sinf(a), 2.05f * cosf(a)));
      box({}, {1.36f, .35f, .39f}, dark, .03f);
      box({0, .195f, 0}, {1.25f, .105f, .244f}, metal, .035f);
      if (i % 5 == 0)
        cyl({0, 0, 0}, {0, -.6f, 0}, .104f, gray);
      f = old;
    }
    for (int j = 0; j < 3; j++) {
      float a = 2.0944f * j + .15f;
      Frame old = f;
      f = f * yaw({3 * cosf(a), 1.25f, 2.05f * sinf(a)}, -a);
      box({}, {1.08f, 1.1f, 1.08f}, paper, .036f);
      box({0, .56f, 0}, {.25f, .04f, 1.1f}, dark);
      box({0, .407f, .55f}, {.25f, .285f, .03f}, dark);
      f = old;
    }
  }
  void checklist() {
    az = 27;
    el = 20;
    f = tilt({}, -.65f) * roll({}, -.16f);
    box({}, {3.48f, 4.32f, .26f}, dark, .125f, 5);
    box({0, 0, .18f}, {3.16f, 3.95f, .143f}, paper, .06f);
    box({0, 2.01f, .28f}, {1.54f, .52f, .21f}, metal, .102f);
    torus({0, 2.31f, .28f}, Z, .298f, .096f, metal);
    for (int i = 0; i < 3; i++) {
      float y = 1.04f - i * 1.07f;
      box({-1, y, .26f}, {.64f, .64f, .049f}, dark);
      box({-1, y, .289f}, {.495f, .495f, .025f}, paper);
      if (i != 2) {
        stroke({-1.22f, y + .03f, .33f}, {-1.02f, y - .14f, .33f}, .064f);
        stroke({-1.02f, y - .14f, .33f}, {-.55f, y + .4f, .33f}, .064f);
      }
      box({.46f, y + .11f, .266f}, {1.68f, .13f, .051f}, dark);
      box({.14f, y - .15f, .266f}, {1.04f, .064f, .051f}, dark);
    }
    f = f * roll({2, -.42f, .48f}, -.28f);
    cyl({0, -1.5f, 0}, {0, 1.41f, 0}, .19f, metal, 6);
    cyl({0, -1.89f, 0}, {0, -1.5f, 0}, .013f, paper, 12, .19f);
    cyl({0, 1.41f, 0}, {0, 1.58f, 0}, .202f, dark);
    cyl({0, 1.58f, 0}, {0, 1.89f, 0}, .181f, gray);
  }
  void racks() {
    az = -31;
    el = 19;
    for (int i = 0; i < 3; i++) {
      float y = .9f * i;
      box({0, y - .12f, 0}, {4.3f, .72f, 2.27f}, dark, .11f, 4);
      box({0, y, 0}, {4.63f, .78f, 2.45f}, paper, .144f, 4);
      for (int j = 0; j < 3; j++)
        box({-.79f, y + (j - 1) * .164f, 1.222f}, {2.43f, .074f, .065f}, dark,
            .03f);
      for (int j = 0; j < 3; j++) {
        V p{.889f + .438f * j, y, 1.224f};
        cyl(p, p + Z * .08f, .125f, dark);
        if (i == j)
          cyl(p + Z * .08f, p + Z * .1f, .057f, paper);
      }
      for (int j = 0; j < 7; j++)
        box({-2.315f, y, .66f - .2f * j}, {.024f, .367f, .067f}, dark);
    }
    V p{-1.31f, 2.20f, -.24f};
    cyl(p, p + Y * .8f, .067f, dark);
    orb(p + Y * .8f, ONE * .147f, dark);
    for (int i = 0; i < 2; i++)
      for (int d : {0, 1})
        arc(p + Y * .8f, .39f + i * .255f, PI * d - .84f, 1.68f, .047f);
  }

  // A developer's shop. The awning shades a terminal in the display window.
  void storefront() {
    az = 23;
    el = 15;
    box({0,.08f,0},{5.35f,.16f,2.86f},dark,.065f);
    box({0,.22f,0},{5.28f,.18f,2.79f},paper,.065f);
    box({0,1.54f,-.26f},{4.74f,2.52f,1.81f},paper,.068f);
    box({0,2.85f,-.26f},{5.03f,.22f,2.11f},dark,.07f);
    box({0,3.04f,-.26f},{5.13f,.18f,2.23f},paper,.055f);
    box({-.82f,1.42f,.67f},{2.54f,1.44f,.08f},dark,.035f);
    box({-.82f,.67f,.73f},{2.77f,.14f,.26f},metal,.03f);
    stroke({-1.57f,1.74f,.738f},{-1.13f,1.42f,.738f},.081f,paper);
    stroke({-1.13f,1.42f,.738f},{-1.57f,1.1f,.738f},.081f,paper);
    stroke({-.86f,1.1f,.738f},{-.21f,1.1f,.738f},.078f,paper);
    box({1.36f,1.25f,.68f},{1.29f,1.93f,.08f},dark,.039f);
    box({1.36f,1.25f,.74f},{1.05f,1.79f,.06f},metal,.026f);
    orb({1.69f,1.13f,.808f},ONE*.088f,dark);
    for(int i=0;i<9;i++){
      const float x=(i-4)*.558f;
      const Ink cloth=i%2?paper:dark;
      beam({x,2.84f,.68f},{x,2.33f,1.45f},.112f,.558f,cloth,X);
      box({x,2.24f,1.45f},{.557f,.244f,.12f},cloth,.03f);
      cyl({x,2.13f,1.39f},{x,2.13f,1.51f},.27f,cloth);
    }
  }
  void telescope() {
    el=9; az=15;
    const V pivot{0,1.67f,0};
    for (auto leg: {V{-1.33f,0,.65f}, V{1.48f,0,.5f}, V{0,0,-1.17f}}) {
      cyl(leg,pivot,.084f,dark);
      cyl(leg,mix(leg,pivot,.62f),.124f,paper);
    }
    orb(pivot,ONE*.275f,dark);
    f=roll({0,2.15f,0},.38f);
    cyl(-X*2.21f,X*2.28f,.225f,metal,36,.59f);
    for(float pos:{-2.2f,-1.4f,.28f,1.9f,2.28f})
      cyl(X*(pos-.07f),X*(pos+.07f),.464f+.08f*pos,dark,36);
    cyl(X*2.26f,X*2.41f,.55f,paper,40);
    cyl(X*2.41f,X*2.47f,.46f,dark,40);
    cyl(X*-2.67f,X*-2.2f,.17f,dark);
    cyl(X*-2.71f,X*-2.65f,.22f,gray);
  }
  void trend() {
    az=-17; el=13;
    float heights[]={.8f,1.75f,1.32f,2.94f,3.57f};
    V prev{};
    for(int i=0;i<5;i++){
      const float x=1.1f*(i-2), h=heights[i];
      box({x,h*.5f,0},{.89f,h,.96f}, i%2?metal:paper,.05f);
      V dot{x,h+.56f,0};
      if(i)stroke(prev,dot,.055f);
      orb(dot,ONE*.16f,dark);prev=dot;
    }
  }
  void phone() {
    az = -22;
    el = 24;
    box({0, .32f, 0}, {3.88f, .62f, 2.42f}, paper, .27f, 5);
    box({0, .076f, 0}, {3.58f, .2f, 2.23f}, dark, .08f);
    f = tilt({0, .89f, -.04f}, .46f);
    box({}, {3.49f, 1.17f, 2.21f}, paper, .325f, 5);
    V p{0, .6f, .02f};
    cyl(p, p + Y * .12f, .92f, dark, 64);
    cyl(p + Y * .121f, p + Y * .16f, .84f, metal, 64);
    torus(p + Y * .16f, Y, .413f, .04f, dark);
    for (int i = 0; i < 10; i++) {
      float a = i * .55f + .51f;
      V q = p + V{.635f * cosf(a), .16f, .635f * sinf(a)};
      cyl(q, q + Y * .022f, .123f, dark, 20);
    }
    f = roll({0, 2.62f, -.45f}, .12f);
    box({}, {4.25f, .61f, .91f}, dark, .27f, 6);
    box({0, .061f, 0}, {4.23f, .63f, .91f}, metal, .275f, 6);
    for (float x : {-1.84f, 1.84f}) {
      orb({x, -.08f, 0}, {.59f, .46f, .57f}, paper);
      cyl({x, -.77f, 0}, {x, -.1f, 0}, .71f, paper, 36, .44f);
      cyl({x, -.81f, 0}, {x, -.69f, 0}, .691f, dark, 36);
    }
    f = {};
    V prev{-2.12f, 2.21f, 0};
    for (int i = 0; i <= 144; i++) {
      float t = i / 144.f, a = t * PI * 2 * 6;
      V q{-2.12f - 1.13f * sinf(t * PI) + .17f * cosf(a) + .35f * t,
          2.25f - 1.92f * t + .19f * sinf(a), .12f * cosf(a)};
      cyl(prev, q, .036f, dark, 8);
      prev = q;
    }
  }
  void resting() {
    az = 15;
    el = 11;
    box({0, .17f, 0}, {4.3f, .58f, 2.79f}, metal, .285f, 8);
    box({0, .19f, 0}, {4.345f, .066f, 2.823f}, dark, .031f);
    box({0, .54f, 0}, {4.09f, .55f, 2.66f}, paper, .272f, 7);
    f = tilt({.4f, .66f, .1f}, -.24f) * roll({}, .06f);
    box({0, .77f, 0}, {2.42f, 1.6f, 1.59f}, paper, .41f, 7);
    box({0, .8f, .71f}, {2.09f, 1.054f, .26f}, dark, .127f, 6);
    for (int d : {-1, 1}) {
      arc({.449f * d, .87f, .86f}, .22f, PI, PI, .051f, paper);
      cyl({1.148f * d, .74f, 0}, {1.37f * d, .74f, 0}, .36f, gray);
    }
    stroke({0, 1.55f, 0}, {.21f, 2.03f, 0}, .066f);
    orb({.21f, 2.03f, 0}, ONE * .151f, dark);
    f = {};
    for (int i = 0; i < 2; i++) {
      V p{-1.94f + i * .61f, 2.24f + i * .58f, .32f};
      float k = .31f + i * .147f;
      stroke(p, p + X * k, .064f);
      stroke(p + X * k, p + Y * k, .064f);
      stroke(p + Y * k, p + Y * k + X * k, .064f);
    }
  }
  void tools() {
    az = 26;
    el = 19;
    box({0, .723f, 0}, {4.39f, 1.406f, 1.98f}, metal, .135f, 5);
    box({0, 1.41f, 0}, {4.48f, .18f, 2.063f}, dark, .067f);
    box({0, 1.5f, 0}, {4.16f, .18f, 1.74f}, gray, .065f);
    for (float x : {-1.51f, 1.51f}) {
      box({x, 1.035f, 1.009f}, {.48f, .811f, .126f}, dark, .05f);
      box({x, 1.042f, 1.091f}, {.35f, .49f, .099f}, paper, .033f);
    }
    for (int i = 0; i < 2; i++) {
      float d = i ? 1 : -1;
      V p{d * .86f, .73f, 1.023f};
      stroke(p, p - X * (.33f * d) + Y * .229f, .068f);
      stroke(p, p - X * (.33f * d) - Y * .229f, .068f);
    }
    stroke({.128f, 1.05f, 1.023f}, {-.128f, .41f, 1.023f}, .061f);
    f = roll({-1.12f, 1.38f, 0}, .36f);
    box({0, .66f, 0}, {.37f, 1.47f, .28f}, paper, .112f);
    arc({0, 1.76f, 0}, .385f, 2.26f, 4.83f, .159f, metal);
    f = roll({1.34f, 1.38f, 0}, -.31f);
    cyl({}, {0, 1.13f, 0}, .134f, dark);
    box({0, 1.27f, 0}, {1.32f, .48f, .514f}, metal, .06f);
    f = roll({.15f, 1.4f, -.42f}, -.06f);
    box({0, .9f, 0}, {.58f, 2.18f, .157f}, paper, .05f);
    for (int i = 0; i < 9; i++)
      box({.167f, .25f + .193f * i, .09f}, {i % 2 ? .206f : .133f, .051f, .03f},
          dark);
  }
};

// Ink coverage is evaluated at print resolution. The same angled screen
// continues across the forms, changing dot radius instead of ink colour.
inline bool dots(float x, float y, float pitch, float value) {
  float a = (x * .876f + y * .482f) / pitch,
        b = (y * .876f - x * .482f) / pitch;
  float dx = fabsf(a - roundf(a)), dy = fabsf(b - roundf(b));
  if (value < .5f)
    return PI * (dx * dx + dy * dy) < value;
  return PI * (sq(.5f - dx) + sq(.5f - dy)) > 1 - value;
}

// A second pass of expressive strokes in page space, in hundredths of the
// width.
struct Stroke {
  V from, to;
  float radius;
};
inline vector<Stroke> accents(const string &name) {
  vector<Stroke> lines;
  auto ray = [&](float x, float y, float a, float length, float width) {
    V p{x, y, 0};
    lines.push_back({p, p + V{cosf(a), sinf(a), 0} * length, width});
  };
  auto burst = [&](float x, float y, float angle) {
    for (int k = -1; k <= 1; k++) {
      float a = angle + k * .6f;
      ray(x + cosf(a) * 4, y + sinf(a) * 4, a, k == 0 ? 6.2f : 4.3f, .57f);
    }
  };
  auto sparkle = [&](float x, float y, float r) {
    for (int i = 0; i < 4; i++)
      ray(x, y, i * PI * .5f, r, .44f);
    for (int i = 0; i < 4; i++)
      ray(x, y, (i + .5f) * PI * .5f, r * .42f, .36f);
  };
  if (name == "projectMap") {
    sparkle(15, 20, 3);
    sparkle(24, 12, 1.45f);
    sparkle(81, 24, 2.35f);
  }
  if (name == "commercial") {
    burst(22,12,3.9f);
    sparkle(87,23,2.25f);
    sparkle(92,15,1.3f);
  }
  if (name == "insights") burst(22,23,3.88f);
  if (name == "terminal") {
    burst(28, 13, 3.68f);
    sparkle(81, 26, 2.7f);
    sparkle(86, 20, 1.4f);
  }
  if (name == "desktop") {
    burst(74, 11, -.56f);
    sparkle(11, 44, 2);
  }
  if (name == "swarms") {
    sparkle(11, 11, 2.4f);
    sparkle(91, 16, 1.75f);
  }
  if (name == "loops") {
    burst(26, 13, 4.24f);
    burst(83, 44, .68f);
  }
  if (name == "tasks") {
    burst(68, 13, -.38f);
    sparkle(22, 28, 3);
    sparkle(16, 34, 1.65f);
  }
  if (name == "infra") {
    burst(81, 20, -.46f);
    sparkle(10, 24, 2);
  }
  if (name == "assistants") {
    burst(26, 13, 3.82f);
    burst(81, 11, -.71f);
  }
  if (name == "resting") {
    sparkle(73, 12, 2.6f);
    sparkle(81, 18, 1.6f);
  }
  if (name == "adjacent") {
    burst(77, 13, -.4f);
    sparkle(13, 18, 2.45f);
  }
  return lines;
}
inline void print(Plate &scene, const string &name, int w, int h) {
  const int ss = 3, W = w * ss, H = h * ss;
  Lens camera({}, direction(scene.az, scene.el), W, H, 1);
  V lo{1e5f, 1e5f, 0}, hi = -lo;
  for (auto &t : scene.triangles)
    for (V p : {t.a.p, t.b.p, t.c.p}) {
      V q{dot(p, camera.right), dot(p, camera.down), 0};
      for (int k : {0, 1}) {
        lo[k] = min(lo[k], q[k]);
        hi[k] = max(hi[k], q[k]);
      }
    }
  camera.center =
      (camera.right * (lo.x + hi.x) + camera.down * (lo.y + hi.y)) * .5f;
  camera.scale = min(.832f * W / (hi.x - lo.x), .835f * H / (hi.y - lo.y));
  Target image(camera);
  image.draw(scene);
  Contact contact(camera, 1.f);
  const float pitch = H / 70.f;
  const int weight = max(1, int(H / 142.f));
  auto strokes = accents(name);
  vector<unsigned char> ink(W * H);
  for (auto [a, b, r] : strokes) {
    a = a * (W * .01f);
    b = b * (W * .01f);
    r *= W * .01f;
    V dir = b - a;
    for (int y = max(0, int(min(a.y, b.y) - r));
         y <= min(H - 1, int(max(a.y, b.y) + r)); y++)
      for (int x = max(0, int(min(a.x, b.x) - r));
           x <= min(W - 1, int(max(a.x, b.x) + r)); x++) {
        V d = V{float(x), float(y), 0} - a;
        V e = d - dir * sat(dot(d, dir) / dot(dir, dir));
        if (dot(e, e) < r * r)
          ink[y * W + x] = 1;
      }
  }
  const V lamp = unit({-.68f, .84f, .61f});
  vector<unsigned char> rgba(w * h * 4);
  parallel(h, [&](int y) {
    for (int x = 0; x < w; x++) {
      int marked = 0, occupied = 0;
      for (int j = 0; j < ss; j++)
        for (int k = 0; k < ss; k++) {
          int u = ss * x + k, v = ss * y + j, i = v * W + u;
          float z = image.d[i];
          const bool inside = z != emptyZ;
          V n = inside ? image.norm[i] : V{};
          float dotEye = dot(n, camera.dir);
          if (dotEye < 0)
            n = -n;
          // A broad silhouette and finer interior lines at changes in depth.
          bool edge = false;
          if (u > weight && u < W - weight && v > weight && v < H - weight) {
            int d = inside ? max(1, weight * 2 / 3) : weight;
            for (int offset : {-d, d, -d * W, d * W}) {
              float other = image.d[i + offset];
              if (other > z + .078f ||
                  (inside && other != emptyZ &&
                   dot(n, image.norm[i + offset]) < .57f)) {
                edge = true;
                break;
              }
            }
          }
          if (!inside && !edge) {
            if (ink[i]) {
              marked++;
              occupied++;
            }
            continue;
          }
          occupied++;
          if (edge) {
            marked++;
            continue;
          }
          V rgbValue = rgb(image.col[i].c);
          float brightness =
              (rgbValue.x * .26f + rgbValue.y * .62f + rgbValue.z * .12f) /
              255.f;
          float occlusion = contact.amount(image, u, v, z, n, 1.12f);
          float shade =
              1 - brightness + .23f - .39f * dot(n, lamp) + .54f * occlusion;
          if (brightness < .22f || fabsf(dotEye) < .18f)
            shade = 1;
          else
            shade = clamp(shade, .034f, .91f);
          if (name == "terminal" &&
              (image.col[i].c == 0x83f4a6 || image.col[i].c == scene.m.gold.c))
            shade = 0;
          if (dots(u, v, pitch, shade))
            marked++;
        }
      if (!occupied)
        continue;
      int idx = (y * w + x) * 4;
      int tint = 255 - 245 * marked / occupied;
      rgba[idx] = rgba[idx + 1] = rgba[idx + 2] = tint;
      rgba[idx + 3] = (255 * occupied + ss * ss / 2) / (ss * ss);
    }
  });
  std::ofstream out(name + ".rgba", std::ios::binary);
  out.write(reinterpret_cast<const char *>(rgba.data()), rgba.size());
  if (!out)
    throw std::runtime_error("Cannot save " + name);
}
inline void renderCovers(int w, int h) {
  struct Scene {
    const char *id;
    void (Plate::*build)();
  };
  for (auto scene : std::initializer_list<Scene>{{"desktop", &Plate::windows},
                                                 {"commercial", &Plate::storefront},
                                                 {"projectMap", &Plate::telescope},
                                                 {"insights", &Plate::trend},
                                                 {"swarms", &Plate::swarm},
                                                 {"loops", &Plate::conveyor},
                                                 {"tasks", &Plate::checklist},
                                                 {"infra", &Plate::racks},
                                                 {"assistants", &Plate::phone},
                                                 {"resting", &Plate::resting},
                                                 {"adjacent", &Plate::tools}}) {
    Plate p;
    (p.*scene.build)();
    print(p, scene.id, w, h);
  }
  Plate p;
  p.az = 43;
  p.el = 22;
  p.terminal();
  print(p, "terminal", w, h);
}
} // namespace press
