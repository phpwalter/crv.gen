#!/usr/bin/env node
// crv.gen command line.
//   build   full site build
//   home    rebuild index.html (daily featured shows and genres)
//   queue   process the database rebuild queue
//   images  regenerate published images from assets-master
//   config  print the resolved configuration (password hidden)

const command = process.argv[2] ?? 'help';

const commands = {
  async config() {
    const { config } = await import('./config.js');
    const safe = { ...config, db: { ...config.db, password: config.db.password ? '********' : '' } };
    console.log(JSON.stringify(safe, null, 2));
  },
  async build() { notYet('build'); },
  async home() { notYet('home'); },
  async queue() { notYet('queue'); },
  async images() { notYet('images'); },
  async help() {
    console.log('Usage: crv-gen <build|home|queue|images|config>');
  },
};

function notYet(name) {
  console.error(`"${name}" is not implemented yet.`);
  process.exitCode = 1;
}

const run = commands[command] ?? commands.help;
run().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
