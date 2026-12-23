import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // The 3D scene follows React Three Fiber's documented pattern: three.js
    // objects (uniforms, matrices, the camera) are created once and mutated
    // every frame inside useFrame, without re-rendering. This React-Compiler
    // rule forbids exactly that, and the project doesn't use the compiler.
    files: ["src/world/**/*.{ts,tsx}"],
    rules: { "react-hooks/immutability": "off" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Not ours to lint: copied third-party skills, and git-ignored scratch files.
    ".claude/**",
    ".shots/**",
  ]),
]);

export default eslintConfig;
