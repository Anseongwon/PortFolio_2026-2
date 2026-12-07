import { fragmentSource, metaballScene, vertexSource } from "./metaball-scene";
import { homeIntroRipple } from "./home-intro-state";

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
}

export function createMetaballRenderer(gl: WebGL2RenderingContext, mobile: boolean) {
  const quality = mobile ? metaballScene.mobile : metaballScene.desktop;
  const bubbles = mobile ? metaballScene.bubbles.filter((bubble) => bubble.mobile) : metaballScene.bubbles;
  const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource(bubbles.length, quality.steps, mobile ? 2 : 3));
  const program = gl.createProgram();
  if (program && vertex && fragment) {
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
  }
  if (vertex) gl.deleteShader(vertex);
  if (fragment) gl.deleteShader(fragment);
  if (!program || !gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (program) gl.deleteProgram(program);
    return null;
  }

  const triangle = gl.createBuffer();
  const layout = gl.createVertexArray();
  function destroy() {
    gl.deleteVertexArray(layout);
    gl.deleteBuffer(triangle);
    gl.deleteProgram(program);
  }
  if (!triangle || !layout) {
    destroy();
    return null;
  }
  gl.useProgram(program);
  gl.bindVertexArray(layout);
  gl.bindBuffer(gl.ARRAY_BUFFER, triangle);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "aPosition");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const uniforms = {
    resolution: gl.getUniformLocation(program, "uResolution"),
    extent: gl.getUniformLocation(program, "uExtent"),
    depth: gl.getUniformLocation(program, "uDepth"),
    bubbles: gl.getUniformLocation(program, "uBubble[0]"),
    connection: gl.getUniformLocation(program, "uConnection"),
    shading: gl.getUniformLocation(program, "uShading"),
    dark: gl.getUniformLocation(program, "uDark"),
    ripple: gl.getUniformLocation(program, "uIntroRipple"),
  };
  const positions = new Float32Array(bubbles.length * 4);
  const connection = Math.max(0.001, metaballScene.connection);

  function draw(width: number, height: number, seconds: number, dark: boolean) {
    const scale = Math.min(quality.scale, Math.sqrt(quality.maxPixels / (width * height)));
    const pixelWidth = Math.max(1, Math.floor(scale * width));
    const pixelHeight = Math.max(1, Math.floor(scale * height));
    if (gl.canvas.width !== pixelWidth) gl.canvas.width = pixelWidth;
    if (gl.canvas.height !== pixelHeight) gl.canvas.height = pixelHeight;
    gl.viewport(0, 0, pixelWidth, pixelHeight);

    const unit = Math.min(width, height);
    const spanX = width / unit;
    const spanY = height / unit;
    let back = Infinity;
    let front = -Infinity;
    bubbles.forEach(({ at, radius, drift, pace }, index) => {
      const angle = seconds * metaballScene.speed * pace;
      const vertical = angle * (0.86 + index * 0.018);
      const phase = index * 0.71;
      const depth = at[2] + 0.09 * (Math.sin(angle * 1.35 + phase) - Math.sin(phase));
      const size = radius * metaballScene.size * (mobile ? metaballScene.mobileSize : 1)
        * (1 + 0.035 * (Math.sin(angle * 0.78 + phase) - Math.sin(phase)));
      const offset = index * 4;
      positions[offset] = spanX * (at[0] * Math.cos(angle) + drift[0] * Math.sin(angle));
      positions[offset + 1] = spanY * (at[1] * Math.cos(vertical) + drift[1] * Math.sin(vertical));
      positions[offset + 2] = depth;
      positions[offset + 3] = size;
      front = Math.max(front, depth + size);
      back = Math.min(back, depth - size);
    });
    gl.uniform2f(uniforms.resolution, pixelWidth, pixelHeight);
    gl.uniform2f(uniforms.extent, spanX, spanY);
    gl.uniform2f(uniforms.depth, front + connection, back - connection);
    gl.uniform4fv(uniforms.bubbles, positions);
    gl.uniform1f(uniforms.connection, connection);
    gl.uniform1f(uniforms.shading, metaballScene.shading);
    gl.uniform1f(uniforms.dark, dark ? 1 : 0);
    gl.uniform3f(uniforms.ripple, homeIntroRipple.radius / unit, homeIntroRipple.strength, unit);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  return { draw, destroy, fps: quality.fps };
}
