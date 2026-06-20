declare module 'marchingsquares' {
  type Ring = [number, number][];
  interface Options {
    noFrame?: boolean;
    successCallback?: (...args: unknown[]) => void;
    verbose?: boolean;
  }
  export function isoLines(data: number[][], threshold: number, options?: Options): Ring[];
  export function isoBands(data: number[][], lower: number, bandWidth: number, options?: Options): Ring[];
  export function isoContours(data: number[][], threshold: number, options?: Options): Ring[];
}
