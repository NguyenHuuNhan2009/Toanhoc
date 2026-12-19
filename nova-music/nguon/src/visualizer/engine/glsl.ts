/* Các đoạn GLSL dùng chung cho mọi vật thể trong thế giới 3D. */

export const COMMON = /* glsl */ `
#define PI 3.14159265359
uniform float uTime;
uniform float uFlow;      // đồng hồ chảy theo độ lớn âm thanh (nhạc nhẹ → chậm)
uniform float uSpin;      // góc quay thiên hà (tích luỹ)
uniform float uLineFlow;  // đồng hồ đường năng lượng (treble → nhanh)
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
uniform float uWaveT[4];
uniform float uWaveA[4];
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

// sóng xung kích do bass lan ra từ trung tâm
float ripples(float d) {
    float h = 0.0;
    for (int i = 0; i < 4; i++) {
        float age = uTime - uWaveT[i];
        if (age < 0.0 || age > 6.0) continue;
        float x = (d - age * 17.0) / (2.0 + age * 0.9);
        h += uWaveA[i] * exp(-x * x) * exp(-age * 0.65);
    }
    return h;
}

float pointerFx(vec2 g) {
    vec2 q = g - uPointer.xy;
    return uPointer.z * exp(-dot(q, q) / 22.0);
}

float sparkle(float seed, float speed) {
    return pow(fract(seed * 43.758 + uTime * speed * (0.4 + fract(seed * 7.13))), 28.0);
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
    float amp = 0.35 + uLevel * 1.5 + uBassL * 1.1;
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
