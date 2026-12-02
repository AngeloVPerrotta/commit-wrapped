// Módulos que wrangler empaqueta como binarios (ver "rules" en wrangler.jsonc).
declare module '*.wasm' {
  const module: WebAssembly.Module;
  export default module;
}

declare module '*.woff' {
  const data: ArrayBuffer;
  export default data;
}
