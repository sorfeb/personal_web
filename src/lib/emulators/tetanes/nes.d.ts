/* tslint:disable */
/* eslint-disable */

export class Nes {
    free(): void;
    [Symbol.dispose](): void;
    has_battery(): boolean;
    /**
     * Inserts a cartridge. Its battery is the page's to keep, so the deck stores nothing.
     */
    constructor(rom: Uint8Array | number[], sample_rate: number);
    next_frame(): void;
    /**
     * The picture as RGBA, 256 by 240.
     */
    picture(): Uint8Array;
    press(button: number, down: boolean): void;
    restore(save: Uint8Array | number[]): void;
    save(): Uint8Array;
    /**
     * The last frame's sound, one channel, -1 to 1.
     */
    sound(): Float32Array;
}

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_nes_free: (a: number, b: number) => void;
    readonly nes_has_battery: (a: number) => number;
    readonly nes_new: (a: number, b: number, c: number) => [number, number, number];
    readonly nes_next_frame: (a: number) => [number, number];
    readonly nes_picture: (a: number) => [number, number];
    readonly nes_press: (a: number, b: number, c: number) => void;
    readonly nes_restore: (a: number, b: number, c: number) => void;
    readonly nes_save: (a: number) => [number, number];
    readonly nes_sound: (a: number) => [number, number];
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_exn_store: (a: number) => void;
    readonly __externref_table_alloc: () => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
