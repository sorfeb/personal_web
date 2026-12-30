//! TetaNES behind the few calls that src/lib/emulators/nes.ts makes. Built by build.sh.

use tetanes_core::{
    control_deck::{Clocked, Config},
    input::{JoypadBtn, Player},
    prelude::ControlDeck,
};
use wasm_bindgen::prelude::*;

/// The controller's buttons, in the order JavaScript numbers them.
const BUTTONS: [JoypadBtn; 8] = [
    JoypadBtn::Up,
    JoypadBtn::Down,
    JoypadBtn::Left,
    JoypadBtn::Right,
    JoypadBtn::A,
    JoypadBtn::B,
    JoypadBtn::Start,
    JoypadBtn::Select,
];

#[wasm_bindgen]
pub struct Nes {
    deck: ControlDeck,
}

#[wasm_bindgen]
impl Nes {
    /// Inserts a cartridge. Its battery is the page's to keep, so the deck stores nothing.
    #[wasm_bindgen(constructor)]
    pub fn new(rom: &[u8], sample_rate: f32) -> Result<Nes, JsError> {
        let mut deck = ControlDeck::with_config(Config::default().with_sram_dir(None));
        deck.set_sample_rate(sample_rate);
        deck.load_rom("game", &mut &rom[..])?;
        Ok(Nes { deck })
    }

    pub fn has_battery(&self) -> bool {
        self.deck.cart_battery_backed().unwrap_or(false)
    }

    pub fn next_frame(&mut self) -> Result<(), JsError> {
        while self.deck.clock_frame()? == Clocked::Continue {}
        Ok(())
    }

    /// The picture as RGBA, 256 by 240.
    pub fn picture(&mut self) -> Vec<u8> {
        self.deck.frame_buffer().to_vec()
    }

    /// The last frame's sound, one channel, -1 to 1.
    pub fn sound(&self) -> Vec<f32> {
        self.deck.audio_samples().to_vec()
    }

    pub fn press(&mut self, button: usize, down: bool) {
        if let Some(&button) = BUTTONS.get(button) {
            self.deck.joypad_mut(Player::One).set_button(button, down);
        }
    }

    pub fn save(&mut self) -> Vec<u8> {
        self.deck.sram().to_vec()
    }

    pub fn restore(&mut self, save: &[u8]) {
        self.deck.set_sram(save);
    }
}
