declare module 'colorthief' {
  type RGB = [number, number, number];
  export default class ColorThief {
    getColor(img: HTMLImageElement, quality?: number): RGB;
    getPalette(img: HTMLImageElement, colorCount?: number, quality?: number): RGB[];
  }
}
