// Leaves out two Windows files that only WebGPU needs. No game here uses WebGPU, and without them
// AnandhGames.exe stays well under the 100 MB that GitHub allows for a file on the downloads branch.
const fs = require('fs');
const path = require('path');

exports.default = async ({ appOutDir }) => {
  for (const name of ['dxcompiler.dll', 'dxil.dll']) fs.rmSync(path.join(appOutDir, name), { force: true });
};
