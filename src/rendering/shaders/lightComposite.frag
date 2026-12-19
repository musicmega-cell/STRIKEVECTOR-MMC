#version 300 es
precision highp float;

in vec2 vTextureCoord;
out vec4 finalColor;

uniform sampler2D uTexture;        // Main world scene albedo
uniform sampler2D uIrradiance;     // Resolved Cascade 0 irradiance
uniform sampler2D uNormalMap;      // Optional normalRT (flat = 0.5, 0.5, 1.0)

uniform compositeUniforms {
    float uAmbientStrength;        // e.g., 0.16
    float uUseNormals;             // 1.0 if normalRT active, else 0.0
};

void main() {
    vec4 albedo = texture(uTexture, vTextureCoord);
    vec3 gi = texture(uIrradiance, vTextureCoord).rgb;

    float normalFactor = 1.0;
    if (uUseNormals > 0.5) {
        vec3 n = normalize(texture(uNormalMap, vTextureCoord).xyz * 2.0 - 1.0);
        vec3 keyDir = normalize(vec3(0.25, -0.5, 0.82));
        normalFactor = mix(0.75, 1.25, max(dot(n, keyDir), 0.0));
    }

    vec3 ambient = vec3(uAmbientStrength) * normalFactor;
    vec3 lit = albedo.rgb * (ambient + gi * normalFactor);

    finalColor = vec4(lit, albedo.a);
}
