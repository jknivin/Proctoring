const { exec } = require("child_process");

module.exports = function runDocker(videoPath) {
  return new Promise((resolve, reject) => {
    exec(
      `docker run --rm -v ${process.cwd()}/uploads:/data analyzer ${videoPath}`,
      (err, stdout) => {
        if (err) reject(err);
        else resolve(JSON.parse(stdout));
      }
    );
  });
};
