// Orchestration Atlas lettering. Units: cap top 6, x-height 25, baseline 78.
// These are original outlines. No installed font, image or external SVG is
// read.
#pragma once
#include <fstream>
#include <sstream>
#include <stdexcept>
#include <string>
#include <string_view>

namespace lettering {
struct Glyph {
  int width;
  const char *path;
};

inline Glyph glyph(char c) {
  switch (c) {
  case 'O':
    return {73,
            "M36 4C58 4 72 19 72 42S58 80 36 80 0 65 0 42 14 4 36 4Z"
            "M36 19C24 19 17 28 17 42S24 65 36 65 55 56 55 42 48 19 36 19Z"};
  case 'r':
    return {37,
            "M1 78V26H15L17 34Q22 23 36 25L34 41C22 39 18 45 18 56V73L13 78Z"};
  case 'c':
    return {50, "M49 34L39 44Q35 39 29 39C14 39 14 65 29 65Q35 65 40 59L50 69"
                "Q43 79 28 79C-9 79-8 24 28 24Q42 24 49 34Z"};
  case 'h':
    return {53, "M1 78V11L7 5H18V31C28 19 52 21 52 44V78H35V48Q35 39 27 39"
                "Q18 39 18 50V78Z"};
  case 'e':
    return {53, "M52 56H17C18 68 34 69 42 61L51 70Q43 80 27 79C-9 79-8 24 27 24"
                "Q55 24 52 56ZM17 46H37Q36 36 27 36Q19 36 17 46Z"};
  case 's':
    return {46, "M44 31L37 42C28 36 17 34 17 40C17 47 45 42 45 62"
                "C45 82 15 84 0 72L7 61C16 68 29 70 29 64C29 57 1 61 1 42"
                "C1 24 25 19 44 31Z"};
  case 't':
    return {37, "M7 26V16L13 10H24V26H37V39H24V58Q24 68 35 64L37 76"
                "C23 83 7 78 7 60V39H0V26Z"};
  case 'a':
    return {54, "M52 26V78H37L36 73C23 87 0 77 0 52C0 27 22 16 36 30L40 26Z"
                "M16 52C16 70 36 70 36 52C36 34 16 34 16 52Z"};
  case 'i':
    return {20, "M2 78V26H19V72L13 78ZM1 12Q1 3 10 3T20 12Q20 21 10 21T1 12Z"};
  case 'o':
    return {55, "M27.5 24C64 24 64 79 27.5 79S-9 24 27.5 24ZM27.5 38"
                "C13 38 13 65 27.5 65S42 38 27.5 38Z"};
  case 'n':
    return {53, "M1 78V26H15L17 32C28 19 52 21 52 44V78H35V48Q35 39 27 39"
                "Q18 39 18 50V78Z"};
  case 'A':
    return {73, "M0 78L25 11Q27 5 34 5H45L73 78H54L50 65H23L18 78Z"
                "M27 51H45L36 24Z"};
  case 'l':
    return {21, "M2 78V11L8 5H19V78Z"};
  default:
    throw std::runtime_error("No outline for that character");
  }
}

inline void draw(bool symbol, bool lightInk = false) {
  std::ostringstream paths;
  const std::string_view title = symbol ? "O" : "Orchestration Atlas";
  const char *color = lightInk ? "#f9faf4" : "#103e32";
  int x = 0;
  for (char letter : title) {
    if (letter == ' ') {
      x += 15;
      color = lightInk ? "#71e7ac" : "#087754";
      continue;
    }
    auto g = glyph(letter);
    paths << "<path transform=\"translate(" << x << " 0)\" fill=\"" << color
          << "\" d=\"" << g.path << "\"/>\n";
    x += g.width + 3;
    if (letter == 'A') x -= 6; // tuck the t into the slope of the capital
  }
  // Two halves of a compass needle occupy the open counter of the capital O.
  paths << "<path fill=\"#e38a26\" d=\"M47 24L43 45 29 38Z\"/>\n"
           "<path fill=\"#13936a\" d=\"M25 60L29 38 43 45Z\"/>\n";
  const char *file = symbol ? "compass.svg" : lightInk ? "wordmark-dark.svg" : "wordmark.svg";
  std::ofstream svg(file, std::ios::binary);
  svg << "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"-2 0 " << x + 1
      << " 84\" fill-rule=\"evenodd\" role=\"img\"><title>Orchestration "
         "Atlas</title>\n"
      << paths.str() << "</svg>\n";
  if (!svg)
    throw std::runtime_error("Unable to write logo");
}
} // namespace lettering
