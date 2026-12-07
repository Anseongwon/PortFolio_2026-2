export const metaballScene = {
  size: 1,
  speed: 1,
  connection: 0.135,
  shading: 1,
  mobileSize: 1.18,
  desktop: { maxPixels: 480_000, scale: 0.8, fps: 30, steps: 40 },
  mobile: { maxPixels: 130_000, scale: 0.68, fps: 24, steps: 32 },
  bubbles: [
    { at: [-0.46, 0.36, 0.03], radius: 0.29, drift: [0.31, -0.42], pace: 0.062, mobile: true },
    { at: [0.46, 0.31, -0.08], radius: 0.31, drift: [-0.52, 0.21], pace: -0.078, mobile: true },
    { at: [-0.26, -0.39, 0.10], radius: 0.285, drift: [0.48, 0.33], pace: 0.082, mobile: true },
    { at: [0.34, -0.43, -0.11], radius: 0.27, drift: [0.34, 0.44], pace: -0.067, mobile: false },
    { at: [-0.28, 0.19, 0.12], radius: 0.116, drift: [-0.45, 0.34], pace: 0.094, mobile: true },
    { at: [-0.11, 0.34, -0.01], radius: 0.085, drift: [0.51, -0.32], pace: -0.113, mobile: false },
    { at: [0.14, 0.04, 0.11], radius: 0.108, drift: [0.42, -0.47], pace: 0.104, mobile: true },
    { at: [0.30, -0.15, -0.05], radius: 0.12, drift: [-0.49, 0.42], pace: -0.093, mobile: true },
    { at: [-0.51, -0.17, -0.13], radius: 0.099, drift: [0.30, 0.49], pace: 0.084, mobile: false },
  ],
} as const;

export const vertexSource = `#version 300 es
in vec2 aPosition;
void main() { gl_Position = vec4(aPosition, 0.0, 1.0); }`;

export function fragmentSource(count: number, steps: number, ripples: number) {
  return `#version 300 es
precision highp float;
out vec4 color;

const int COUNT = ${count};
const int STEPS = ${steps};
const int RIPPLES = ${ripples};
uniform vec4 uBubble[COUNT];
uniform vec2 uResolution;
uniform vec2 uExtent;
uniform vec2 uDepth;
uniform float uConnection;
uniform float uShading;
uniform float uDark;
uniform vec3 uIntroRipple;

float blendWeight(float a, float b) {
  return clamp(0.5 + 0.5 * (b - a) / uConnection, 0.0, 1.0);
}

float surfaceDistance(vec3 point) {
  float distance = length(point - uBubble[0].xyz) - uBubble[0].w;
  for (int i = 1; i < COUNT; i++) {
    vec4 bubble = uBubble[i];
    float next = length(point - bubble.xyz) - bubble.w;
    float weight = blendWeight(distance, next);
    distance = mix(next, distance, weight) - uConnection * weight * (1.0 - weight);
  }
  return distance;
}

vec3 surfaceNormal(vec3 point) {
  vec3 delta = point - uBubble[0].xyz;
  float lengthToCenter = length(delta);
  float distance = lengthToCenter - uBubble[0].w;
  vec3 gradient = delta / max(lengthToCenter, 0.00001);
  for (int i = 1; i < COUNT; i++) {
    vec4 bubble = uBubble[i];
    delta = point - bubble.xyz;
    lengthToCenter = length(delta);
    float next = lengthToCenter - bubble.w;
    float weight = blendWeight(distance, next);
    gradient = mix(delta / max(lengthToCenter, 0.00001), gradient, weight);
    distance = mix(next, distance, weight) - uConnection * weight * (1.0 - weight);
  }
  return normalize(gradient + vec3(0.0, 0.0, 0.00001));
}

void main() {
  vec2 pixelPosition = gl_FragCoord.xy / uResolution - 0.5;
  vec2 xy = pixelPosition * uExtent;
  float pixel = uExtent.y / uResolution.y;
  float ground = mix(0.944, 0.060, uDark) + 0.020 * (pixelPosition.y + 0.35);
  float closest = 2.0;
  vec3 nearest = vec3(xy, uDepth.x);
  float z = uDepth.x;

  bool possible = false;
  for (int i = 0; i < COUNT; i++) {
    vec4 bubble = uBubble[i];
    if (length(xy - bubble.xy) < bubble.w + uConnection) possible = true;
  }

  if (possible) {
    for (int step = 0; step < STEPS; step++) {
      vec3 point = vec3(xy, z);
      float distance = surfaceDistance(point);
      if (distance < closest) {
        closest = distance;
        nearest = point;
      }
      if (distance < pixel * 0.42 || z < uDepth.y) break;
      z -= max(distance * 0.9, pixel * 0.26);
    }
  }

  float coverage = 1.0 - smoothstep(pixel * 0.33, pixel * 1.32, closest);
  if (coverage > 0.0) {
    vec3 normal = surfaceNormal(nearest);
    vec3 light = normalize(vec3(-0.48, 0.75, 0.63));
    float diffuse = max(dot(normal, light), 0.0);
    float up = normal.y * 0.5 + 0.5;
    float broadLight = pow(max(dot(normal, normalize(vec3(-0.24, 0.64, 1.0))), 0.0), 6.0);
    float depth = clamp(nearest.z * 0.17, -0.08, 0.08);
    float matte = mix(0.69, 0.112, uDark) + depth * mix(0.25, 0.13, uDark)
      + uShading * (mix(0.235, 0.122, uDark) * diffuse
      + mix(0.051, 0.028, uDark) * up + 0.018 * broadLight);
    ground = mix(ground, matte, coverage);
  }
  if (uIntroRipple.y > 0.0) {
    float distanceFromImpact = length(xy);
    float gap = clamp(uIntroRipple.z * 0.05, 24.0, 52.0) / uIntroRipple.z;
    float crestWidth = 6.0 / uIntroRipple.z;
    float direction = dot(xy / max(distanceFromImpact, 0.0001), vec2(-0.60, 0.80));
    float reflection = 0.0;
    for (int i = 0; i < RIPPLES; i++) {
      float crest = uIntroRipple.x - float(i) * gap;
      if (crest > 0.0) {
        float slope = (distanceFromImpact - crest) / crestWidth;
        float ridge = exp(-slope * slope * 1.7);
        float trough = exp(-(slope + 1.05) * (slope + 1.05));
        reflection += (ridge * (0.034 + 0.025 * direction) - trough * 0.045) / (1.0 + float(i) * 0.6);
      }
    }
    ground += reflection * uIntroRipple.y;
  }
  color = vec4(vec3(ground), 1.0);
}`;
}
