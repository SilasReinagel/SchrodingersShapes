// One triangle covers the board. Geometry and highlights are evaluated in the fragment shader.
const vertex = 'attribute vec2 pos; void main() { gl_Position = vec4(pos, 0., 1.); }';
const fragment = `
precision mediump float;
uniform vec2 size;
uniform vec2 center;
uniform float progress;
uniform float signature;
float boxSDF(vec2 p, vec2 halfSize) {
  vec2 d = abs(p) - halfSize;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
void main() {
  vec2 uv = vec2(gl_FragCoord.x / size.x, 1.0 - gl_FragCoord.y / size.y);
  vec2 p = (uv - center) * size / min(size.x, size.y);
  float t = progress;
  float fade = smoothstep(0.0, 0.10, t) * (1.0 - smoothstep(0.64,1.0,t));
  float distanceFromCenter = length(p);
  float ring = exp(-120.0 * abs(distanceFromCenter - 0.52 * t));
  float horizontal = exp(-135.0 * abs(p.y)) * exp(-5.0 * abs(abs(p.x) - (0.7-0.9*t)));
  float vertical = exp(-135.0 * abs(p.x)) * exp(-5.0 * abs(abs(p.y) - (0.7-0.9*t)));
  float split = smoothstep(0.30,0.69,t);
  float circle = exp(-130.0*abs(length(p-vec2(-.10*split,.01))-.054));
  float square = exp(-130.0*abs(boxSDF(p-vec2(.10*split,.01),vec2(.049))));
  float angle = atan(p.y, p.x + .00001);
  float sweep = 1.0 - pow(1.0 - t, 3.0);
  float corona = exp(-95.0*abs(distanceFromCenter - .58*sweep)) * (.55 + .45*cos(18.0*angle + 8.0*t));
  float spokes = pow(.5 + .5*cos(12.0*angle + .7), 32.0) * exp(-12.0*abs(distanceFromCenter - .48*sweep));
  float prism = exp(-125.0*abs(distanceFromCenter*(1.0 + .16*cos(6.0*angle + 1.7*t)) - .38*sweep));
  float warm = .68*corona + .32*spokes + horizontal + signature * split * square;
  float cool = .65*prism + .22*spokes + vertical + signature * split * circle;
  float white = .65 * ring + .12 * exp(-10.0 * distanceFromCenter);
  vec3 rgb = (vec3(1.,.72,.36)*warm + vec3(.44,.99,.93)*cool + vec3(.94,.98,1.)*white) / max(.001,warm+cool+white);
  float alpha = min(.93, warm + cool + white) * fade;
  gl_FragColor = vec4(rgb * alpha, alpha);
}`;

// Return null on any driver or allocation failure so the CSS treatment can take over.
export function createSolveShader(canvas: HTMLCanvasElement, origin: [number, number], signature: boolean) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const shaders: WebGLShader[] = [];
  const program = gl.createProgram();
  const buffer = gl.createBuffer();
  const release = () => {
    gl.deleteBuffer(buffer); gl.deleteProgram(program);
    for (const shader of shaders) gl.deleteShader(shader);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  };
  if (!program || !buffer) { release(); return null; }
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type);
    if (!shader) { release(); return null; }
    shaders.push(shader);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { release(); return null; }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
  const pos = gl.getAttribLocation(program,'pos');
  gl.enableVertexAttribArray(pos);
  gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
  gl.viewport(0,0,canvas.width,canvas.height);
  gl.uniform2f(gl.getUniformLocation(program,'size'), canvas.width, canvas.height);
  gl.uniform2f(gl.getUniformLocation(program,'center'), ...origin);
  gl.uniform1f(gl.getUniformLocation(program,'signature'), signature ? 1 : 0);
  const uniform = gl.getUniformLocation(program,'progress');
  return {
    draw: (progress: number) => { gl.uniform1f(uniform, progress); gl.drawArrays(gl.TRIANGLES,0,3); },
    release,
  };
}
