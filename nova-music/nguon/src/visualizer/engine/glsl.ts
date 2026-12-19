/* Các đoạn GLSL dùng chung cho mọi vật thể trong thế giới 3D. */

export const COMMON = /* glsl */ `
#define PI 3.14159265359
uniform float uTime;
uniform float uFlow;      // đồng hồ chảy theo độ lớn âm thanh (nhạc nhẹ → chậm)
uniform float uSpin;      // góc quay thiên hà (tích luỹ)
uniform float uLineFlow;  // đồng hồ đường năng lượng (treble → nhanh)
uniform float uSparkT;    // đồng hồ lấp lánh (treble → nhanh)
uniform float uBass;
uniform float uBassL;     // bass × độ nhạy bass
uniform float uMid;
uniform float uTreble;
uniform float uLevel;
uniform float uBeat;      // đường bao nhịp × cường độ beat
uniform float uHeight;    // độ cao địa hình
uniform float uGlow;      // cường độ phát sáng
uniform float uFogDensity;
uniform float uCoreLight;
uniform vec3 uColA;
uniform vec3 uColB;
uniform vec3 uColC;
uniform vec3 uFogColor;
uniform vec3 uCorePos;
uniform vec3 uPointer;    // x, z thế giới, độ mạnh
uniform sampler2D uAudio;
uniform sampler2D uNoise;
uniform float uWaveT[8];
uniform float uWaveA[8];
uniform float uWaveSpeed; // tốc độ mặt sóng (đơn vị / giây)
uniform float uWaveRise;  // thời gian sóng mạnh dần lên ở tâm (giây)
uniform float uElastic;   // độ đàn hồi 0..1
uniform float uGlowResp;  // phản ứng ánh sáng theo âm thanh
// lịch sử chuyển động (512 mẫu, 120 Hz): r = nâng do bass, g = ánh sáng, b = treble, a = năng lượng
uniform sampler2D uHist;
uniform float uHistHead;  // toạ độ u của "hiện tại"
uniform float uHistRate;  // khoảng u ứng với 1 giây
uniform float uPropSpeed; // tốc độ lan truyền chuyển động từ tâm (đơn vị / giây)
uniform float uJitter;    // lệch pha ngẫu nhiên giữa các khối (giây)
uniform int uModeA;
uniform int uModeB;
uniform float uMorph;
uniform float uMorphLift;

float hash11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float nz(vec2 p) { return texture2D(uNoise, p).r; }
vec4 nz4(vec2 p) { return texture2D(uNoise, p); }
float spec(float x) { return texture2D(uAudio, vec2(clamp(x, 0.0, 1.0) * 0.99 + 0.005, 0.25)).r; }
float waveAt(float x) { return texture2D(uAudio, vec2(fract(x), 0.75)).r * 2.0 - 1.0; }
// khoảng cách tới tâm → dải tần: tâm là bass, càng xa càng lên treble
float bandOf(float d) { return pow(clamp(d / 75.0, 0.0, 1.0), 0.7) * 0.9; }

// chuyển động của tâm cách đây delay giây (nội suy tuyến tính giữa các mẫu → liên tục theo thời gian)
vec4 histAt(float delay) {
    return texture2D(uHist, vec2(uHistHead - clamp(delay, 0.0, 4.0) * uHistRate, 0.5));
}
// lan truyền: khối ở vị trí g lặp lại chuyển động của tâm sau d / uPropSpeed giây
// (cộng nhiễu không gian và lệch pha riêng từng khối) → các khối lân cận nối tiếp nhau như mặt nước,
// không bao giờ đổi chiều cao cùng lúc
vec4 flowAt(vec2 g, float d, float seed) {
    float wobble = (texture2D(uNoise, g * 0.021 + 0.37).a - 0.5) * 9.0;
    return histAt(max(0.0, d + wobble) / uPropSpeed + seed * uJitter);
}
// độ nâng do bass tại khoảng cách d: gần tâm mạnh, xa tâm yếu dần
float liftAt(vec2 g, float d, float seed, float radius) {
    return flowAt(g, d, seed).r * exp(-d * d / (radius * radius));
}

// sóng năng lượng do bass mạnh lan ra từ trung tâm:
// sườn trước dốc (lên nhanh), đuôi dài (xuống chậm), hõm đàn hồi nhỏ phía sau, tắt dần theo khoảng cách
float ripples(float d) {
    float h = 0.0;
    for (int i = 0; i < 8; i++) {
        float age = uTime - uWaveT[i];
        if (age < 0.0 || age > 7.0) continue;
        float x = d - age * uWaveSpeed;
        // độ rộng sườn theo tốc độ: mỗi khối luôn có ≥ ~120 ms để nâng lên và ≥ ~200 ms để hạ xuống
        float lead = max(1.8 + age * 0.9, uWaveSpeed * 0.12);
        float tail = max(3.5 + age * 2.6, uWaveSpeed * 0.2);
        // độ rộng đổi liên tục từ sườn trước sang đuôi (không đổi độ cong đột ngột ở đỉnh sóng)
        float u = x / lead;
        float s = mix(lead, tail, 0.5 - 0.5 * u / sqrt(1.0 + u * u));
        float w = exp(-x * x / (s * s));
        float q = (x + tail * 1.25) / (tail * 0.55);
        w -= uElastic * 0.4 * exp(-q * q);
        // sóng mạnh dần lên ở tâm theo đường cong bậc 5 (liên tục tới gia tốc)
        float r = clamp(age / uWaveRise, 0.0, 1.0);
        float fade = r * r * r * (r * (r * 6.0 - 15.0) + 10.0) * exp(-age * 0.7) / (1.0 + d * 0.012);
        h += uWaveA[i] * w * fade;
    }
    // nhiều sóng chồng lên nhau: bão hoà mềm thay vì cộng dồn vô hạn
    return h / (1.0 + abs(h) * 0.3);
}

// vệt sáng mảnh ở mặt sóng: ánh cyan chạy dọc bề mặt khi sóng đi qua
float waveFront(float d) {
    float h = 0.0;
    for (int i = 0; i < 8; i++) {
        float age = uTime - uWaveT[i];
        if (age < 0.0 || age > 7.0) continue;
        float x = (d - age * uWaveSpeed) / (0.9 + age * 0.35);
        h += uWaveA[i] * exp(-x * x) * smoothstep(0.0, uWaveRise, age) * exp(-age * 0.8) / (1.0 + d * 0.012);
    }
    return h;
}

float pointerFx(vec2 g) {
    vec2 q = g - uPointer.xy;
    return uPointer.z * exp(-dot(q, q) / 22.0);
}

// lấp lánh: pha chạy theo đồng hồ tích luỹ uSparkT (nhanh hơn khi treble mạnh).
// Không nhân uTime với tốc độ biến thiên — cách đó làm pha nhảy cóc và nhấp nháy loạn khi treble đổi.
float sparkle(float seed, float k) {
    float f = fract(seed * 43.758 + uSparkT * k * (0.4 + fract(seed * 7.13)));
    return pow(1.0 - abs(f * 2.0 - 1.0), 24.0); // sáng lên rồi tắt đối xứng, không vụt tắt
}

vec3 rotateAxis(vec3 v, vec3 axis, float ang) {
    float c = cos(ang);
    float s = sin(ang);
    return v * c + cross(axis, v) * s + axis * dot(axis, v) * (1.0 - c);
}

// mặt biển số: dùng chung cho khối voxel và hạt bọt sóng
float oceanBase(vec2 g) {
    float t = uFlow;
    float h = sin(dot(g, vec2(0.11, 0.045)) + t * 1.25) * 0.9;
    h += sin(dot(g, vec2(-0.065, 0.105)) + t * 1.6) * 0.6;
    h += sin(dot(g, vec2(0.2, -0.16)) + t * 2.2) * 0.28;
    h += (nz(g * 0.018 + vec2(t * 0.012, -t * 0.009)) - 0.5) * 2.6;
    return h;
}
float oceanHeight(vec2 g, float d) {
    // biên độ sóng biển theo năng lượng và bass đã lan truyền tới vị trí này
    vec4 fl = flowAt(g, d, 0.0);
    float amp = 0.35 + fl.a * 1.5 + fl.r * 0.9 * exp(-d * d / 6400.0);
    return 1.1 + oceanBase(g) * amp * uHeight + spec(bandOf(d)) * 2.4 * uHeight + ripples(d) * 3.2 * uHeight + pointerFx(g) * 1.6;
}

vec3 skyColor(vec3 dir) {
    vec3 horizon = uFogColor * 1.25 + uColA * 0.01;
    vec3 top = vec3(0.0, 0.003, 0.006);
    return mix(horizon, top, smoothstep(-0.02, 0.45, dir.y));
}

// sương mù 3D + tán xạ ánh sáng quanh lõi năng lượng (giả thể tích)
vec3 applyFog(vec3 col, vec3 wp) {
    vec3 toP = wp - cameraPosition;
    float dist = length(toP);
    float f = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
    vec3 cd = normalize(uCorePos - cameraPosition);
    float scatter = pow(max(dot(toP / dist, cd), 0.0), 10.0) * uCoreLight;
    vec3 fogc = uFogColor + uColA * scatter * 0.08;
    col += uColA * scatter * (1.0 - exp(-dist * 0.015)) * 0.04;
    return mix(col, fogc, f);
}
`;

export const MORPH = /* glsl */ `
// tiến độ morph của từng vật thể: lan từ tâm ra ngoài như một làn sóng biến hình
float morphAt(float d, float seed) {
    // uMorph = 1 luôn đưa mọi vật thể (kể cả ở rìa xa nhất ~410) tới đích
    float m = clamp(uMorph * 1.72 - min(d / 410.0, 1.0) * 0.6 - seed * 0.12, 0.0, 1.0);
    return m * m * (3.0 - 2.0 * m);
}
`;
