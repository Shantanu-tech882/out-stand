// Learn more https://docs.expo.io/guides/customizing-metro
const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

// Ensure Node module resolution finds unhoisted workspace dependencies (like expo-router)
// when expo CLI runs in an npm workspace with isolated React versions.
const mobileNodeModules = path.resolve(__dirname, "node_modules");
if (!process.env.NODE_PATH) {
  process.env.NODE_PATH = mobileNodeModules;
} else if (!process.env.NODE_PATH.includes(mobileNodeModules)) {
  process.env.NODE_PATH = `${mobileNodeModules}${path.delimiter}${process.env.NODE_PATH}`;
}
require("module").Module._initPaths();

const workspaceRoot = path.resolve(__dirname, "../..");
const projectRoot = __dirname;

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(projectRoot);

// 1. Watch all files within the monorepo so @smartstudy/shared is accessible
config.watchFolders = [workspaceRoot];

// 2. Preserve nodeModulesPaths resolution for unhoisted packages
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(workspaceRoot, "node_modules"),
];

module.exports = config;
