// SPDX-License-Identifier: GPL-2.0-or-later
// Runs the real keymap in the QMK simulator and checks what each computer would type.
#include "keyboard_report_util.hpp"
#include "keycode.h"
#include "test_common.hpp"
// after test_common.hpp, which defines its types
#include "action_tapping.h"
#include "test_fixture.hpp"
#include "test_keymap_key.hpp"
extern "C" {
#include "action_layer.h"
#include "keymap_introspection.h"
#include "os_detection.h"
#include "rgb_matrix.h"
#include "dynamic_keymap.h"
#include "layers.h"
}
#include <algorithm>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>
using testing::_;
using testing::AnyNumber;
// Real computer: 0 = Linux us(altgr-intl), 1 = Mac ABC (ANSI), 2 = Mac ABC (thinks it is ISO)
// \1=n tilde \2=N tilde \3=dead acute \4=dead diaeresis \5=inverted ? \6=inverted ! \x7f=something else
static int host_layout = 0;
static bool dead_key = false;
static char to_char(uint8_t c, uint8_t m) {
    bool s = m & 0x22;
    bool lin = host_layout == 0, g = lin ? (m & 0x40) : (m & 0x44);
    if (m & (lin ? 0x9D : 0x99)) return 0x7f;
    if (host_layout == 2) {
        if (c == KC_GRV)
            c = KC_NUBS;
        else if (c == KC_NUBS)
            c = KC_GRV;
    }
    bool d = dead_key;
    dead_key = false;
    if (g) {
        if (lin) switch (c) {
                case KC_N:
                    return s ? 2 : 1;
                case KC_QUOT:
                    return s ? 4 : 3;
                case KC_SLSH:
                    return s ? 0x7f : 5;
                case KC_1:
                    return s ? 6 : 0x7f;
            }
        else
            switch (c) {
                case KC_N:
                    if (s) return 0x7f;
                    dead_key = true;
                    return 0;
                case KC_E:
                    return s ? 0x7f : 3;
                case KC_U:
                    return s ? 0x7f : 4;
                case KC_SLSH:
                    return s ? 5 : 0x7f;
                case KC_1:
                    return s ? 0x7f : 6;
            }
        return 0x7f;
    }
    if (d) return c == KC_N ? (s ? 2 : 1) : 0x7f;
    if (c == 0x2C) return ' ';
    if (c >= 4 && c <= 29) return (s ? 'A' : 'a') + c - 4;
    if (c >= 30 && c <= 39) return (s ? "!@#$%^&*()" : "1234567890")[c - 30];
    switch (c) {
        case KC_GRV:
            return s ? '~' : '`';
        case KC_MINS:
            return s ? '_' : '-';
        case KC_EQL:
            return s ? '+' : '=';
        case KC_LBRC:
            return s ? '{' : '[';
        case KC_RBRC:
            return s ? '}' : ']';
        case KC_BSLS:
            return s ? '|' : '\\';
        case KC_SCLN:
            return s ? ':' : ';';
        case KC_QUOT:
            return s ? '"' : '\'';
        case KC_COMM:
            return s ? '<' : ',';
        case KC_DOT:
            return s ? '>' : '.';
        case KC_SLSH:
            return s ? '?' : '/';
        case KC_NUBS:
        case KC_NUHS:
            return 0x7f;
    }
    return 0;
}
class Turtle : public TestFixture {};
// What a US-English computer would type for each physical key (row order as in keymap.c)
static std::string typed;
static report_keyboard_t last;
static void host(report_keyboard_t& r) {
    uint8_t s = r.mods;
    for (int i = 0; i < KEYBOARD_REPORT_KEYS; i++) {
        uint8_t c = r.keys[i];
        if (!c) continue;
        bool was = false;
        for (int j = 0; j < KEYBOARD_REPORT_KEYS; j++) was |= last.keys[j] == c;
        if (!was) {
            char z = to_char(c, s);
            if (z) typed += z;
        }
    }
    last = r;
}
struct K {
    int r, c;
    char b, s;
};
static const std::vector<K> DVORAK = {
    {0, 0, '$', '~'},    {0, 1, '&', '%'},           {0, 2, '[', '7'}, {0, 3, '{', '5'}, {0, 4, '}', '3'},      {0, 5, '(', '1'},  {6, 5, '=', '9'},
    {6, 4, '*', '0'},    {6, 3, ')', '2'},           {6, 2, '+', '4'}, {6, 1, ']', '6'}, {6, 0, '!', '8'},      {1, 1, ';', ':'},  {1, 2, ',', '<'},
    {1, 3, '.', '>'},    {1, 4, 'p', 'P'},           {1, 5, 'y', 'Y'}, {7, 5, 'f', 'F'}, {7, 4, 'g', 'G'},      {7, 3, 'c', 'C'},  {7, 2, 'r', 'R'},
    {7, 1, 'l', 'L'},    {7, 0, '/', '?'},           {2, 1, 'a', 'A'}, {2, 2, 'o', 'O'}, {2, 3, 'e', 'E'}, {2, 4, 'u', 'U'},  {2, 5, 'i', 'I'},
    {8, 5, 'd', 'D'},    {8, 4, 'h', 'H'}, {8, 3, 't', 'T'}, {8, 2, 'n', 'N'}, {8, 1, 's', 'S'},      {8, 0, '-', '_'},  {8, 6, '\3', '\4'},
    {10, 1, '\1', '\2'}, {3, 1, '\'', '"'},          {3, 2, 'q', 'Q'}, {3, 3, 'j', 'J'}, {3, 4, 'k', 'K'},      {3, 5, 'x', 'X'},  {9, 5, 'b', 'B'},
    {9, 4, 'm', 'M'},    {9, 3, 'w', 'W'},           {9, 2, 'v', 'V'}, {9, 1, 'z', 'Z'}, {4, 1, '#', '`'},      {4, 2, '\\', '|'}, {10, 2, '@', '^'}};
static void fix_iso() {
    keyrecord_t r = {};
    r.event.pressed = true;
    process_record_user(keycode_at_keymap_location_raw(FN, 4, 1), &r);
}
TEST_F(Turtle, ProgrammerDvorak) {
    TestDriver d;
    EXPECT_CALL(d, send_keyboard_mock(_)).Times(AnyNumber()).WillRepeatedly([](report_keyboard_t& r) { host(r); });
    for (int mode = 0; mode < 5; mode++) {
        host_layout = (int[]){0, 1, 2, 1, 0}[mode];
        bool detect_mac = (bool[]){0, 1, 1, 0, 1}[mode], wrong = mode >= 3;
        process_detected_host_os_user(detect_mac ? OS_MACOS : OS_LINUX);
        if (mode == 2) fix_iso();
        for (auto shiftpos : {std::pair<int, int>{3, 0}, {9, 0}}) {
            std::vector<KeymapKey> ks;
            for (auto& k : DVORAK) ks.emplace_back(0, k.c, k.r, keycode_at_keymap_location_raw(0, k.r, k.c));
            KeymapKey sh(0, shiftpos.second, shiftpos.first, keycode_at_keymap_location_raw(0, shiftpos.first, shiftpos.second));
            {
                layer_state_t g = layer_state;
                layer_state = 0;
                set_keymap({sh});
                layer_state = g;
            }
            for (auto& k : ks) add_key(k);
            for (size_t i = 0; i < ks.size(); i++) {
                if (wrong && (DVORAK[i].b == 1 || DVORAK[i].b == 3)) continue;
                typed.clear();
                tap_key(ks[i], 30);
                idle_for(700);
                EXPECT_EQ(typed, std::string(1, DVORAK[i].b));
                typed.clear();
                sh.press();
                run_one_scan_loop();
                idle_for(20);
                tap_key(ks[i], 300);
                idle_for(50);
                tap_key(ks[i], 30);
                idle_for(20);
                sh.release();
                run_one_scan_loop();
                idle_for(50);
                EXPECT_EQ(typed, std::string(2, DVORAK[i].s)) << DVORAK[i].b;
                // shift released first, then key
                typed.clear();
                sh.press();
                run_one_scan_loop();
                ks[i].press();
                run_one_scan_loop();
                idle_for(20);
                sh.release();
                run_one_scan_loop();
                idle_for(20);
                ks[i].release();
                run_one_scan_loop();
                idle_for(700);
                EXPECT_EQ(typed, std::string(1, DVORAK[i].s)) << "rollover " << DVORAK[i].b;
                EXPECT_EQ(last.mods, 0);
            }
            // fast rolls of shifted sequence & unshifted pairs
            for (size_t i = 0; i + 1 < ks.size(); i++) {
                if (DVORAK[i].b < 5 || DVORAK[i + 1].b < 5) continue;
                typed.clear();
                ks[i].press();
                run_one_scan_loop();
                ks[i + 1].press();
                run_one_scan_loop();
                ks[i].release();
                run_one_scan_loop();
                ks[i + 1].release();
                run_one_scan_loop();
                idle_for(20);
                EXPECT_EQ(typed, (std::string{DVORAK[i].b, DVORAK[i + 1].b}));
                typed.clear();
                sh.press();
                run_one_scan_loop();
                ks[i].press();
                run_one_scan_loop();
                ks[i + 1].press();
                run_one_scan_loop();
                ks[i].release();
                run_one_scan_loop();
                ks[i + 1].release();
                run_one_scan_loop();
                sh.release();
                run_one_scan_loop();
                idle_for(700);
                EXPECT_EQ(typed, (std::string{DVORAK[i].s, DVORAK[i + 1].s}));
            }
        }
        if (mode == 2) fix_iso();
    }
    host_layout = 0;
}

// all layers of the real keymap
struct Sent {
    uint8_t m, k;
};
static std::vector<Sent> reports;
class Keymap : public Turtle {
   public:
    TestDriver d;
    KeymapKey key(int r, int c) { return KeymapKey(0, c, r, keycode_at_keymap_location_raw(0, r, c)); }
    void SetUp() override {
        reports.clear();
        typed.clear();
        last = {};
        EXPECT_CALL(d, send_keyboard_mock(_)).Times(AnyNumber()).WillRepeatedly([](report_keyboard_t& r) {
            host(r);
            for (int i = 0; i < KEYBOARD_REPORT_KEYS; i++)
                if (r.keys[i]) {
                    reports.push_back({r.mods, r.keys[i]});
                    return;
                }
            reports.push_back({r.mods, 0});
        });
        bool f = true;
        for (int l : {BASE, QWERTY, MAPLE, UNIVERSAL, NUM, FN})
            for (int r = 0; r < 12; r++)
                for (int c = 0; c < 7; c++) {
                    KeymapKey k(l, c, r, keycode_at_keymap_location_raw(l, r, c));
                    if (f) {
                        set_keymap({k});
                        f = false;
                    } else
                        add_key(k);
                }
        layer_clear();
        process_detected_host_os_user(OS_LINUX);
    }
    void down(int r, int c) {
        auto k = key(r, c);
        k.press();
        run_one_scan_loop();
    }
    void up(int r, int c) {
        auto k = key(r, c);
        k.release();
        run_one_scan_loop();
    }
    void tap(int r, int c, int ms = 5) {
        down(r, c);
        idle_for(ms);
        up(r, c);
        idle_for(5);
    }
    std::pair<int, int> press(int r, int c) {
        reports.clear();
        tap(r, c);
        Sent b{0, 0};
        for (auto x : reports)
            if (x.k) b = x;
        if (!b.k)
            for (auto x : reports)
                if (x.m) b = x;
        return {b.m, b.k};
    }
    std::pair<int, int> with_fn(int r, int c) {
        down(4, 0);
        auto x = press(r, c);
        up(4, 0);
        return x;
    }
    std::string typing(std::initializer_list<std::pair<int, int>> v) {
        typed.clear();
        for (auto p : v) tap(p.first, p.second);
        idle_for(50);
        return typed;
    }
};
#define P(m, k) (std::pair<int, int>(m, k))
TEST_F(Keymap, Shortcuts) {
    const int C = 1, S = 2, G = 8;
    auto lin = [&] {
        EXPECT_EQ(press(1, 6), P(C, KC_C));
        EXPECT_EQ(press(2, 6), P(C, KC_V));
        EXPECT_EQ(press(7, 6), P(C, KC_X));
        EXPECT_EQ(press(6, 6), P(C, KC_Z));
        EXPECT_EQ(with_fn(4, 3), P(0, KC_HOME));
        EXPECT_EQ(with_fn(4, 4), P(0, KC_END));
        EXPECT_EQ(with_fn(7, 1), P(0, KC_PSCR));
        EXPECT_EQ(with_fn(9, 3), P(G, KC_W));
        EXPECT_EQ(with_fn(9, 2), P(C | G, KC_LEFT));
        EXPECT_EQ(with_fn(9, 1), P(C | G, KC_RGHT));
    };
    auto mac = [&] {
        EXPECT_EQ(press(1, 6), P(G, KC_C));
        EXPECT_EQ(press(2, 6), P(G, KC_V));
        EXPECT_EQ(press(7, 6), P(G, KC_X));
        EXPECT_EQ(press(6, 6), P(G, KC_Z));
        EXPECT_EQ(with_fn(4, 3), P(G, KC_LEFT));
        EXPECT_EQ(with_fn(4, 4), P(G, KC_RGHT));
        EXPECT_EQ(with_fn(7, 1), P(C | S | G, KC_4));
        EXPECT_EQ(with_fn(9, 3), P(C, KC_UP));
        EXPECT_EQ(with_fn(9, 2), P(C, KC_LEFT));
        EXPECT_EQ(with_fn(9, 1), P(C, KC_RGHT));
    };
    lin();
    process_detected_host_os_user(OS_MACOS);
    mac();
    process_detected_host_os_user(OS_UNSURE);
    mac();
    process_detected_host_os_user(OS_LINUX);
    lin();
    with_fn(3, 2);
    mac();
    with_fn(3, 2);
    lin();
    EXPECT_EQ(press(2, 0), P(C, 0));
    EXPECT_EQ(press(5, 5), P(G, 0));
    EXPECT_EQ(press(1, 0), P(0, KC_ESC));
    EXPECT_EQ(press(11, 6), P(0, KC_TAB));
}
TEST_F(Keymap, OneShotShift) {
    typed.clear();
    tap(11, 5);
    tap(2, 1);
    tap(2, 1);
    EXPECT_EQ(typed, "Aa");
    idle_for(300);
    typed.clear();
    tap(11, 5);
    tap(0, 2);
    tap(0, 2);
    EXPECT_EQ(typed, "7[");
    idle_for(300);
    typed.clear();
    tap(11, 5);
    tap(1, 1);
    tap(1, 1);
    EXPECT_EQ(typed, ":;");
    idle_for(300);
    reports.clear();
    down(11, 5);
    idle_for(300);
    up(11, 5);
    EXPECT_EQ(reports.front().m, 4);
    EXPECT_EQ(last.mods, 0);
    typed.clear();
    tap(2, 1);
    EXPECT_EQ(typed, "a");
}
TEST_F(Keymap, CapsWord) {
    down(3, 0);
    down(9, 0);
    up(9, 0);
    up(3, 0);
    idle_for(20);
    EXPECT_EQ(typing({{2, 1}, {10, 1}, {8, 0}, {2, 3}, {11, 1}, {2, 1}}), "A\2-E a");
}
TEST_F(Keymap, SpanishOnMac) {
    host_layout = 1;
    process_detected_host_os_user(OS_MACOS);
    EXPECT_EQ(typing({{10, 1}, {8, 6}, {2, 1}}), "\1\3a");
    idle_for(300);
    EXPECT_EQ(typing({{11, 5}, {10, 1}, {10, 1}, {11, 5}, {8, 6}, {2, 4}}), "\2\1\4u");
    idle_for(300);
    down(3, 0);
    down(9, 0);
    up(9, 0);
    up(3, 0);
    idle_for(20);
    EXPECT_EQ(typing({{2, 1}, {10, 1}, {8, 0}, {2, 3}, {11, 1}, {2, 1}}), "A\2-E a");
    host_layout = 0;
}
TEST_F(Keymap, Layers) {
    with_fn(3, 3);
    EXPECT_EQ(typing({{1, 1}, {1, 2}, {9, 3}, {8, 1}, {8, 0}, {0, 1}}),
              "qw,\1\3"
              "1");
    typed.clear();
    down(3, 0);
    tap(9, 3);
    tap(9, 2);
    tap(0, 2);
    tap(6, 3);
    tap(6, 1);
    up(3, 0);
    EXPECT_EQ(typed, ";:\"(=");
    EXPECT_EQ(typing({{4, 1}, {4, 2}}), "<>");
    with_fn(1, 0);
    EXPECT_EQ(typing({{1, 2}, {2, 1}}), ",a");
    with_fn(3, 4);
    EXPECT_EQ(typing({{1, 1}, {5, 1}, {7, 5}}), "1 i");
    with_fn(1, 0);
    tap(0, 6);
    EXPECT_EQ(typing({{7, 4}, {7, 3}, {10, 4}}), "780");
    tap(0, 6);
    EXPECT_EQ(typing({{7, 4}}), "g");
    typed.clear();
    with_fn(7, 0);
    with_fn(10, 1);
    EXPECT_EQ(typed, "\5\6");
    host_layout = 1;
    process_detected_host_os_user(OS_MACOS);
    typed.clear();
    with_fn(7, 0);
    with_fn(10, 1);
    EXPECT_EQ(typed, "\5\6");
    host_layout = 0;
}
// ---- Light
extern "C" {
extern uint8_t shown[38][3];
extern int frames;
}
TEST_F(Keymap, LightLimit) {
    int worst = 0;
    rgb_matrix_enable();
    rgb_matrix_set_flags(LED_FLAG_ALL);
    for (int mode = 1; mode <= RGB_MATRIX_CUSTOM_TURTLE_COLORS; mode++)
        for (int mac = 0; mac < 2; mac++) {
            process_detected_host_os_user(mac ? OS_MACOS : OS_LINUX);
            rgb_matrix_mode(mode);
            rgb_matrix_sethsv(130, 255, 255);
            idle_for(200);
            int c0 = frames, mx = 0, ms = 0;
            bool id = true;
            long tot = 0;
            for (int t = 0; t < 3000; t++) {
                if (t % 400 == 0) down(2, 1);
                if (t % 400 == 20) up(2, 1);
                run_one_scan_loop();
                int s = 0;
                for (int i = 0; i < 38; i++)
                    for (int k = 0; k < 3; k++) {
                        s += shown[i][k];
                        if (i != 1 && shown[i][k] > mx) mx = shown[i][k];
                    }
                if (s > ms) ms = s;
                tot += s;
                int r = shown[1][0], g = shown[1][1], b = shown[1][2];
                id &= mac ? (r == g && g == b && r > 0) : (r > g && g >= 1 && b == 0);
            }
            EXPECT_LE(ms, 400);
            EXPECT_TRUE(id) << mode << " mac" << mac;
            EXPECT_GT(frames, c0 + 50);
            if (ms > worst) worst = ms;
        }
    with_fn(1, 1);
    idle_for(300);
    int s = 0;
    for (int i = 0; i < 38; i++)
        if (i != 1)
            for (int k = 0; k < 3; k++) s += shown[i][k];
    EXPECT_EQ(s, 0);
    EXPECT_GT(shown[1][0], 20);
    with_fn(1, 1);
    rgb_matrix_mode(4);
    idle_for(300);
    s = 0;
    for (int i = 0; i < 38; i++) s += shown[i][0];
    EXPECT_GT(s, 50);
    with_fn(3, 3);
    EXPECT_TRUE(turtle_mac);
    with_fn(1, 0);
    EXPECT_TRUE(turtle_mac);
}

extern "C" {
void via_custom_value_command_kb(uint8_t*, uint8_t);
extern uint8_t turtle_colors[76][3];
void keyboard_post_init_kb(void);
}
TEST_F(Keymap, PerKeyColors) {
    rgb_matrix_set_flags(LED_FLAG_ALL);
    rgb_matrix_sethsv(0, 255, 100);
    keyboard_post_init_kb();
    EXPECT_EQ(turtle_colors[75][1], 0xC0);
    for (int i = 0; i < 76; i += 9) {
        uint8_t b[32] = {7, 0, 1, (uint8_t)i, (uint8_t)(76 - i < 9 ? 76 - i : 9)};
        via_custom_value_command_kb(b, 32);
        EXPECT_EQ(b[0], 7);
    }
    uint8_t b[32] = {7, 0, 1, 10, 2, 255, 0, 0, 0, 0, 255};
    via_custom_value_command_kb(b, 32);
    rgb_matrix_mode(RGB_MATRIX_CUSTOM_TURTLE_COLORS);
    idle_for(300);
    EXPECT_EQ(shown[10][0], 100);
    EXPECT_EQ(shown[10][1], 0);
    EXPECT_EQ(shown[11][2], 100);
    EXPECT_EQ(shown[12][0] + shown[12][1] + shown[12][2], 0);
    uint8_t sv[32] = {9, 0};
    via_custom_value_command_kb(sv, 32);
    memset(turtle_colors, 1, sizeof turtle_colors);
    keyboard_post_init_kb();
    EXPECT_EQ(turtle_colors[10][0], 255);
    EXPECT_EQ(turtle_colors[12][0], 0);
    uint8_t g[32] = {8, 0, 1, 9, 3};
    via_custom_value_command_kb(g, 32);
    EXPECT_EQ(g[8], 255);
    uint8_t wrong[32] = {7, 0, 1, 70, 9};
    via_custom_value_command_kb(wrong, 32);
    EXPECT_EQ(wrong[0], 0xFF);
    process_detected_host_os_user(OS_MACOS);
    uint8_t n[32] = {8, 0, 2};
    via_custom_value_command_kb(n, 32);
    EXPECT_EQ(n[3], 4);
    EXPECT_EQ(n[4], 1);
    EXPECT_EQ(n[5], 76);
    uint8_t channel[32] = {8, 9, 2};
    via_custom_value_command_kb(channel, 32);
    EXPECT_EQ(channel[0], 0xFF);
}
// ---- Layers made in Turtle Config
extern "C" {
bool via_command_kb(uint8_t*, uint8_t);
extern int refusals;
}
class Layers : public Keymap {
   public:
    struct Packet {
        uint8_t b[32];
    };
    // Like via.c: first via_command_kb and, if it lets it through, the custom commands.
    Packet send(std::vector<uint8_t> bytes) {
        Packet p = {};
        std::copy(bytes.begin(), bytes.end(), p.b);
        if (!via_command_kb(p.b, 32) && p.b[0] >= 7 && p.b[0] <= 9) via_custom_value_command_kb(p.b, 32);
        return p;
    }
    int create(int place, std::string name = "") {
        std::vector<uint8_t> b = {7, 0, 4, (uint8_t)place};
        b.insert(b.end(), name.begin(), name.end());
        Packet p = send(b);
        return p.b[0] == 0xFF ? -p.b[31] : p.b[24];
    }
    int remove(int place) {
        Packet p = send({7, 0, 5, (uint8_t)place});
        return p.b[0] == 0xFF ? -p.b[31] : 1;
    }
    uint32_t present() {
        Packet p = send({8, 0, 2});
        return p.b[6] << 24 | p.b[7] << 16 | p.b[8] << 8 | p.b[9];
    }
    int used() {
        Packet p = send({8, 0, 2});
        return p.b[10] << 8 | p.b[11];
    }
    std::string name(int place) {
        Packet p = send({8, 0, 6, (uint8_t)place});
        return p.b[0] == 0xFF ? "refused" : std::string((char*)&p.b[4]);
    }
    void SetUp() override {
        Keymap::SetUp();
        send({6}); // back to the factory
    }
    void TearDown() override {
        send({6});
        layer_clear();
    }
};
enum { NO_SPACE = -1, NOT_ALLOWED = -2 };

TEST_F(Layers, CreateNameAndDelete) {
    EXPECT_EQ(present(), FACTORY_LAYERS);
    EXPECT_EQ(used(), 6 * 188);
    Packet info = send({8, 0, 2});
    EXPECT_EQ(info.b[12] << 8 | info.b[13], 32 * 188);
    EXPECT_EQ(info.b[14], 188);

    dynamic_keymap_set_keycode(4, 11, 6, KC_A); // leftovers of an old layer
    EXPECT_EQ(create(255, "Games"), 4);
    EXPECT_EQ(create(255, "12345678901234567890"), 5);
    EXPECT_EQ(used(), 8 * 188);
    EXPECT_EQ(name(4), "Games");
    for (int i = 0; i < 84; i++) EXPECT_EQ(dynamic_keymap_get_keycode(4, i / 7, i % 7), KC_TRNS);

    EXPECT_EQ(send({7, 0, 6, 4, 'W', 'o', 'w'}).b[0], 7);
    EXPECT_EQ(name(4), "Wow");
    keyboard_post_init_kb(); // unplugged and plugged in again
    EXPECT_EQ(present(), FACTORY_LAYERS | 0x30);

    // The keys that opened it stop working, the rest stay.
    int n = 0;
    for (int code : std::vector<int>{MO(4), TG(4), TO(4), OSL(4), MO(5), TG(FN), KC_B}) dynamic_keymap_set_keycode(5, 0, n++, code);
    layer_state_set((layer_state_t)1 << 4);
    EXPECT_TRUE(layer_state_is(4));
    EXPECT_EQ(remove(4), 1);
    EXPECT_FALSE(layer_state_is(4));
    n = 0;
    for (int code : std::vector<int>{KC_NO, KC_NO, KC_NO, KC_NO, MO(5), TG(FN), KC_B}) EXPECT_EQ(dynamic_keymap_get_keycode(5, 0, n++), code);
    layer_on(4);
    EXPECT_FALSE(layer_state_is(4));
    EXPECT_EQ(name(4), "refused");
    EXPECT_EQ(create(255), 4); // the place is used again
}
TEST_F(Layers, FactoryLayersComeBack) {
    dynamic_keymap_set_keycode(UNIVERSAL, 0, 0, KC_A);
    EXPECT_EQ(remove(UNIVERSAL), 1);
    with_fn(2, 1); // Fn + A
    EXPECT_EQ(layer_state, 0);
    EXPECT_EQ(create(UNIVERSAL), UNIVERSAL);
    EXPECT_EQ(dynamic_keymap_get_keycode(UNIVERSAL, 0, 0), KC_GRV);
    with_fn(2, 1);
    EXPECT_TRUE(layer_state_is(UNIVERSAL));
}
TEST_F(Layers, RefusesWhatIsNotAllowed) {
    for (int place : {(int)BASE, (int)FN, 4, 200}) EXPECT_EQ(remove(place), NOT_ALLOWED) << place;
    for (int place : {(int)BASE, (int)NUM, (int)FN}) EXPECT_EQ(create(place), NOT_ALLOWED) << place;
    for (int place : {4, 32, (int)QWERTY}) EXPECT_EQ(name(place), "refused") << place;
    EXPECT_EQ(send({7, 0, 6, QWERTY, 'x'}).b[31], 2);
    EXPECT_EQ(send({7, 0, 9}).b[0], 0xFF);
    EXPECT_EQ(present(), FACTORY_LAYERS);
}
TEST_F(Layers, NoSpaceLeft) {
    for (int i = 4; i <= 29; i++) EXPECT_EQ(create(255), i);
    EXPECT_EQ(present(), 0xFFFFFFFF);
    EXPECT_EQ(used(), 32 * 188);
    EXPECT_EQ(create(255), NO_SPACE);
    EXPECT_EQ(create(32), NO_SPACE);
    EXPECT_EQ(remove(17), 1);
    EXPECT_EQ(create(255), 17);
}
// Changes sent by any program, not only by Turtle Config.
TEST_F(Layers, RefusesKeysThatDoNotFit) {
    auto accepted = [&](std::vector<uint8_t> b) {
        int    before = refusals;
        Packet p      = send(b);
        EXPECT_EQ(refusals - before, p.b[0] == 0xFF);
        if (p.b[0] == 0xFF) EXPECT_EQ(p.b[31], 1);
        return p.b[0] != 0xFF;
    };
    EXPECT_TRUE(accepted({5, 0, 0, 0, 0, KC_A}));
    EXPECT_FALSE(accepted({5, 4, 0, 0, 0, KC_A}));  // a layer that was not created
    EXPECT_FALSE(accepted({5, 32, 0, 0, 0, KC_A})); // more than there can be
    EXPECT_FALSE(accepted({5, 0, 12, 0, 0, KC_A}));
    EXPECT_FALSE(accepted({5, 0, 0, 7, 0, KC_A}));
    EXPECT_TRUE(accepted({19, 0, 0, 28}));
    EXPECT_FALSE(accepted({19, 0, 0, 29}));
    EXPECT_TRUE(accepted({19, 4 * 168 / 256, 4 * 168 % 256 - 28, 28}));
    EXPECT_FALSE(accepted({19, 4 * 168 / 256, 4 * 168 % 256 - 26, 28})); // the last byte falls in the next layer
    EXPECT_FALSE(accepted({19, 0xFF, 0xFF, 28}));
    EXPECT_TRUE(accepted({15, 0, 0, 28}));
    EXPECT_FALSE(accepted({15, 0xFF, 0, 28}));
    EXPECT_FALSE(accepted({15, 0, 0, 40}));
    EXPECT_EQ(present(), FACTORY_LAYERS);
}
// ---- Firmware loaded from Turtle Config
extern "C" int loadings;
TEST_F(Layers, SaysItsHalfAndVersion) {
    Packet info = send({8, 0, 2});
    EXPECT_EQ(info.b[15], 'L');
    EXPECT_EQ(info.b[16], 1);
}
TEST_F(Layers, LoadingMode) {
    TestDriver d;
    EXPECT_CALL(d, send_keyboard_mock(_)).Times(AnyNumber());
    for (auto wrong : std::vector<std::vector<uint8_t>>{{7, 0, 7}, {7, 0, 7, 'G'}, {7, 0, 7, 'G', 'A'}, {7, 0, 7, 'O', 'O'}, {8, 0, 7, 'G', 'O'}}) EXPECT_EQ(send(wrong).b[0], 0xFF);
    idle_for(300);
    EXPECT_EQ(loadings, 0);
    EXPECT_EQ(send({7, 0, 7, 'G', 'O'}).b[0], 7);
    idle_for(50);
    EXPECT_EQ(loadings, 0); // the answer goes first
    idle_for(300);
    EXPECT_EQ(loadings, 1); // once
}
// ---- Letters of other languages
// letters_expected.txt: computer (0 Linux, 1 Mac), letter, 0 plain 1 Shift 2 Caps Word, and the modifiers:key pairs it must send.
// Those pairs were checked against the real XKB and Unicode CLDR tables.
TEST_F(Keymap, Letters) {
    std::ifstream file("tests/turtle/letters_expected.txt");
    std::string line;
    int checked = 0;
    while (std::getline(file, line)) {
        std::istringstream in(line);
        int mac, cp, mode;
        in >> mac >> cp >> mode;
        std::string expected;
        std::getline(in, expected);
        process_detected_host_os_user(mac ? OS_MACOS : OS_LINUX);
        reports.clear();
        if (mode == 1) register_mods(MOD_BIT(KC_LSFT));
        if (mode == 2) caps_word_on();
        uint8_t before = get_mods();
        keyrecord_t r = {};
        r.event.pressed = true;
        EXPECT_FALSE(process_record_user(0x8000 | cp, &r));
        r.event.pressed = false;
        EXPECT_FALSE(process_record_user(0x8000 | cp, &r));
        EXPECT_EQ(get_mods(), before);
        if (mode == 1) unregister_mods(MOD_BIT(KC_LSFT));
        if (mode == 2) {
            EXPECT_TRUE(is_caps_word_on());
            caps_word_off();
        }
        std::ostringstream sent;
        int previous = 0;
        for (auto x : reports) {
            if (x.k && x.k != previous) sent << " " << (int)x.m << ":" << (int)x.k;
            previous = x.k;
        }
        EXPECT_EQ(sent.str(), expected) << line;
        checked++;
    }
    EXPECT_GT(checked, 600);
    // a Ctrl shortcut and an unknown letter type nothing
    keyrecord_t r = {};
    r.event.pressed = true;
    for (uint16_t code : {0x80F1, 0x8001}) {
        if (code == 0x80F1) register_mods(MOD_BIT(KC_LCTL));
        reports.clear();
        process_record_user(code, &r);
        for (auto x : reports) EXPECT_EQ(x.k, 0);
        unregister_mods(MOD_BIT(KC_LCTL));
    }
}
TEST_F(Keymap, Universal) {
    with_fn(2, 1);
    const uint16_t q[] = {KC_Q, KC_W, KC_E, KC_R, KC_T};
    for (int i = 0; i < 5; i++) EXPECT_EQ(press(1, i + 1), P(0, q[i]));
    EXPECT_EQ(press(8, 0), P(0, KC_QUOT));
    EXPECT_EQ(press(10, 1), P(0, KC_RBRC));
    EXPECT_EQ(press(4, 1), P(0, KC_NUBS));
    EXPECT_EQ(press(11, 5), P(64, 0));
    down(3, 0);
    EXPECT_EQ(press(9, 3), P(2, KC_COMM));
    EXPECT_EQ(press(0, 2), P(2, KC_2));
    up(3, 0);
    EXPECT_EQ(with_fn(11, 1), P(8, KC_SPC));
    process_detected_host_os_user(OS_MACOS);
    EXPECT_EQ(with_fn(11, 1), P(1, KC_SPC));
    EXPECT_EQ(press(1, 1), P(0, KC_Q));
    EXPECT_EQ(press(1, 6), P(8, KC_C));
    with_fn(2, 1);
    EXPECT_EQ(press(2, 2), P(0, KC_O));
    process_detected_host_os_user(OS_LINUX);
}

// ---- Thumbs: Shift, Ctrl and Fn, tapped or held
TEST_F(Keymap, Thumbs) {
    const int S1[2] = {5, 4}, C1[2] = {5, 2}, C2[2] = {11, 4}, F1[2] = {11, 2};
    for (int mac = 0; mac < 2; mac++) {
        host_layout = mac;
        process_detected_host_os_user(mac ? OS_MACOS : OS_LINUX);
        // a Shift tap: one key only, with Programmer Dvorak symbols, n tilde and diaeresis
        EXPECT_EQ(typing({{S1[0], S1[1]}, {2, 1}, {2, 1}}), "Aa");
        EXPECT_EQ(typing({{S1[0], S1[1]}, {0, 2}, {0, 2}}), "7[");
        EXPECT_EQ(typing({{S1[0], S1[1]}, {1, 2}, {1, 2}}), "<,");
        EXPECT_EQ(typing({{S1[0], S1[1]}, {10, 1}, {10, 1}}), "\2\1");
        EXPECT_EQ(typing({{S1[0], S1[1]}, {8, 6}, {2, 4}}), "\4u");
        idle_for(300);
        // held
        typed.clear();
        down(5, 4);
        idle_for(400);
        tap(2, 1);
        tap(0, 2);
        tap(8, 1);
        up(5, 4);
        idle_for(20);
        tap(2, 1);
        EXPECT_EQ(typed, "A7Sa");
        EXPECT_EQ(last.mods, 0);
        // fast, without waiting
        typed.clear();
        down(5, 4);
        run_one_scan_loop();
        tap(2, 1);
        up(5, 4);
        tap(2, 1);
        EXPECT_EQ(typed, "Aa");
        // Ctrl
        for (auto c : {C1, C2}) {
            int m = c == C1 ? 1 : 16;
            tap(c[0], c[1]);
            EXPECT_EQ(press(7, 3), P(m, KC_C));
            EXPECT_EQ(press(7, 3), P(0, KC_C));
            down(c[0], c[1]);
            idle_for(400);
            EXPECT_EQ(press(7, 3), P(m, KC_C));
            EXPECT_EQ(press(3, 5), P(m, KC_X));
            up(c[0], c[1]);
            EXPECT_EQ(press(7, 3), P(0, KC_C));
            EXPECT_EQ(last.mods, 0);
        }
        // Ctrl + Shift taps
        tap(5, 2);
        tap(5, 4);
        EXPECT_EQ(press(7, 3), P(3, KC_C));
        EXPECT_EQ(press(7, 3), P(0, KC_C));
        // an Fn tap: only the next key
        tap(11, 2);
        EXPECT_TRUE(layer_state_is(FN));
        EXPECT_EQ(press(0, 1), P(0, KC_F1));
        EXPECT_FALSE(layer_state_is(FN));
        EXPECT_EQ(typing({{2, 1}}), "a");
        tap(11, 2);
        EXPECT_EQ(press(10, 4), P(0, KC_PGUP));
        tap(11, 2);
        EXPECT_EQ(press(10, 3), P(0, KC_PGDN));
        tap(11, 2);
        EXPECT_EQ(press(4, 3), mac ? P(8, KC_LEFT) : P(0, KC_HOME));
        EXPECT_FALSE(layer_state_is(FN));
        EXPECT_EQ(press(4, 3), P(0, KC_LEFT));
        EXPECT_EQ(press(10, 4), P(0, KC_UP));
        tap(11, 2);
        typed.clear();
        tap(7, 0);
        EXPECT_EQ(typed, "\5");
        EXPECT_FALSE(layer_state_is(FN));
        // held
        down(11, 2);
        idle_for(400);
        EXPECT_EQ(press(6, 5), P(0, KC_F6));
        EXPECT_EQ(press(6, 4), P(0, KC_F7));
        up(11, 2);
        EXPECT_FALSE(layer_state_is(FN));
        EXPECT_EQ(typing({{2, 1}}), "a");
        // Fn + Shift: select up to the start of the line
        tap(5, 4);
        tap(11, 2);
        EXPECT_EQ(press(4, 3), mac ? P(10, KC_LEFT) : P(2, KC_HOME));
        EXPECT_FALSE(layer_state_is(FN));
        idle_for(20);
        EXPECT_EQ(last.mods, 0);
        // forgotten after 3 seconds
        tap(5, 4);
        idle_for(3200);
        EXPECT_EQ(typing({{2, 1}}), "a");
        tap(11, 2);
        idle_for(3200);
        EXPECT_FALSE(layer_state_is(FN));
        tap(5, 2);
        idle_for(3200);
        EXPECT_EQ(press(7, 3), P(0, KC_C));
        // changing layers with an Fn tap
        tap(11, 2);
        tap(3, 3);
        EXPECT_EQ(typing({{1, 1}}), "q");
        tap(5, 4);
        EXPECT_EQ(typing({{1, 1}}), "Q");
        tap(11, 2);
        tap(1, 0);
        EXPECT_EQ(typing({{2, 1}}), "a");
        tap(11, 2);
        tap(2, 1);
        EXPECT_EQ(press(1, 1), P(0, KC_Q));
        tap(5, 2);
        EXPECT_EQ(press(1, 1), P(1, KC_Q));
        tap(11, 2);
        tap(1, 0);
        EXPECT_EQ(typing({{2, 1}}), "a");
        // the thumb Shift with the little-finger one also gives Caps Word
        down(5, 4);
        down(9, 0);
        up(9, 0);
        up(5, 4);
        idle_for(20);
        EXPECT_EQ(typing({{2, 1}, {2, 2}, {11, 1}, {2, 1}}), "AO a");
        idle_for(100);
    }
    host_layout = 0;
}

extern "C" bool is_keyboard_left_impl(void);
TEST_F(Keymap, SideIsBuiltIn) {
    EXPECT_TRUE(is_keyboard_left_impl());
}

// ---- Macros made in Turtle Config
class Macros : public Keymap {
   public:
    const int SIZE = dynamic_keymap_macro_get_buffer_size();
    void write(std::string bytes) {
        bytes.resize(SIZE, 0);
        dynamic_keymap_macro_set_buffer(0, SIZE, (uint8_t*)bytes.data());
    }
    void play(int which) {
        keyrecord_t r = {};
        r.event.pressed = true;
        EXPECT_FALSE(process_record_user(QK_MACRO + which, &r));
        r.event.pressed = false;
        EXPECT_FALSE(process_record_user(QK_MACRO + which, &r));
    }
    std::string played(int which, int ms = 1500) {
        typed.clear();
        reports.clear();
        play(which);
        idle_for(ms);
        return typed;
    }
    static std::string code(int c) { return {1, (char)(0x80 | c >> 14), (char)(0x80 | (c >> 7 & 0x7F)), (char)(0x80 | (c & 0x7F))}; }
    static std::string wait(int tens) { return {2, (char)(0x80 | tens >> 7), (char)(0x80 | (tens & 0x7F))}; }
    static std::string macro(std::string name, std::string body) { return name + "\4" + body + std::string(1, 0); }
    void TearDown() override {
        write("");
        host_layout = 0;
    }
};
TEST_F(Macros, TypesTextOnEachComputer) {
    std::string ascii;
    for (char c = ' '; c < 0x7f; c++) ascii += c;
    write(macro("All", ascii) + std::string(1, 0) + macro("A\u00F1o", "a\u00F1o \3\u00F1 \u00BF\u00A1"));
    for (int mode = 0; mode < 3; mode++) {
        host_layout = mode;
        process_detected_host_os_user(mode ? OS_MACOS : OS_LINUX);
        if (mode == 2) fix_iso();
        EXPECT_EQ(played(0), ascii) << mode;
        EXPECT_EQ(played(1), "");
        EXPECT_EQ(played(2), "a\1o \2 \5\6") << mode;
        if (mode == 2) fix_iso();
    }
}
TEST_F(Macros, KeysWaitsAndEuro) {
    write(macro("x", code(C(KC_A)) + code(QK_KB_0) + code(0x8000 | 0xF1) + code(QK_MACRO) + code(MO(FN)) + "\n\t"));
    EXPECT_EQ(played(0), "\x7F\x7F\1"); // the two shortcuts type nothing
    std::vector<std::pair<int, int>> keys;
    for (auto x : reports)
        if (x.k) keys.push_back({x.m, x.k});
    EXPECT_EQ(keys, (std::vector<std::pair<int, int>>{{1, KC_A}, {1, KC_C}, {0x40, KC_N}, {0, KC_ENT}, {0, KC_TAB}}));
    EXPECT_EQ(last.mods, 0);

    write(macro("w", "a" + wait(200) + "b"));
    EXPECT_EQ(played(0, 1900), "a");
    idle_for(200);
    EXPECT_EQ(typed, "ab");

    write(macro("e", "\u20AC")); // three bytes
    played(0);
    EXPECT_EQ(std::count_if(reports.begin(), reports.end(), [](Sent s) { return s.k != 0; }), 1);
}
TEST_F(Macros, AnyKeyStopsIt) {
    write(macro("long", std::string(100, 'x')));
    played(0, 200);
    tap(2, 1); // a: it is not typed
    const std::string so_far = typed;
    EXPECT_GT(so_far.size(), 5u);
    EXPECT_LT(so_far.size(), 50u);
    idle_for(500);
    EXPECT_EQ(typed, so_far);
    EXPECT_EQ(typing({{2, 1}}), "a");
}
TEST_F(Macros, WaitsForShiftAndIgnoresCapsWord) {
    write(macro("m", "ok"));
    typed.clear();
    down(3, 0);
    play(0);
    idle_for(300);
    EXPECT_EQ(typed, "");
    up(3, 0);
    idle_for(300);
    EXPECT_EQ(typed, "ok");
    caps_word_on();
    EXPECT_EQ(played(0), "ok");
}
TEST_F(Macros, UnfinishedOrMissing) {
    std::string bytes = macro("m", "ok");
    bytes.resize(SIZE, 0);
    bytes[SIZE - 1] = 1; // the app was writing
    write(bytes);
    EXPECT_EQ(played(0), "");
    write(std::string(SIZE, 'x')); // no end anywhere
    EXPECT_EQ(played(31), "");
    write("no name");
    EXPECT_EQ(played(0), "");
    printf("Bytes for macros: %d\n", SIZE);
}
