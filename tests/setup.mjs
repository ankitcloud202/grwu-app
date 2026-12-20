// Loaded before the tests (see "test" in package.json). It registers the resolver in hooks.mjs.
import { register } from "node:module";

register("./hooks.mjs", import.meta.url);
