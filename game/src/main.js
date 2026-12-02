// DUSTLINE GP — entrypoint. One job: wire the modules together, run the
// frame loop, and honour `?shot=` staging. No game logic lives here.
import { VIEW_W, VIEW_H, DT } from './config.js';
import { newRace, gridRace, startLights, stepRace } from './race.js';
import { drawWorld } from './render.js';
import { drawHud, drawLights, drawTitle, drawFinish } from './hud.js';
import { makeInput, attachInput, readDrive } from './input.js';
import { makeAudio, unlockAudio, setEngine, beep, toggleMute } from './audio.js';
import { stageShot } from './shots.js';
import { gridOrder } from './rivals.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = parseInt(params.get('seed') || '1', 10) || 1;

const input = makeInput();
attachInput(input);
const audio = makeAudio();

let race;
if (shot) {
  race = stageShot(shot, seed);
} else {
  race = newRace(seed);
  gridRace(race, gridOrder());
}

let last = performance.now();
let acc = 0;
let muted = false;
let prevEnter = false;
let prevR = false;
let prevM = false;
let prevLights = 0;

function frame(now) {
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;

  if (!race.frozen) {
    acc += elapsed;
    while (acc >= DT) {
      acc -= DT;
      if (race.state === 'title') {
        if (input.enter && !prevEnter) {
          unlockAudio(audio);
          startLights(race);
          beep(audio, 440, 0.1, 0.1);
        }
      } else if (race.state === 'lights' || race.state === 'race') {
        const player = race.cars.find((c) => c.def.player);
        const drive = readDrive(input, player, race.camera);
        stepRace(race, drive, DT);
        if (race.lights !== prevLights && race.state === 'lights') {
          beep(audio, 660, 0.09, 0.1);
          prevLights = race.lights;
        }
        if (race.state === 'race' && prevLights !== 0) {
          beep(audio, 880, 0.25, 0.14);
          prevLights = 0;
        }
        if (player) setEngine(audio, Math.min(1, player.speed / 560), player.boost > 0);
      }
      if (input.r && !prevR) {
        race = newRace(seed);
        gridRace(race, gridOrder());
        prevLights = 0;
      }
      if (input.m && !prevM) muted = toggleMute(audio);
      prevEnter = input.enter;
      prevR = input.r;
      prevM = input.m;
    }
  }

  // Draw.
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (race.state === 'title') {
    drawWorld(ctx, race);
    drawTitle(ctx, race);
  } else if (race.state === 'lights') {
    drawWorld(ctx, race);
    drawHud(ctx, race);
    drawLights(ctx, race);
  } else if (race.state === 'finished') {
    drawWorld(ctx, race);
    drawFinish(ctx, race);
  } else {
    drawWorld(ctx, race);
    drawHud(ctx, race);
  }
  void muted;
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
