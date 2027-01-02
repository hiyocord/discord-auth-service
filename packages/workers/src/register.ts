import { SimpleInteractionHandlerRegistry, SimpleInteractionHandlerResolver } from "@hiyocord/discord-interaction-client";
import authBlock from "./auth-block";
import authButton from "./auth-button";
import authInit from "./auth-init";

export const registry = new SimpleInteractionHandlerRegistry();
registry.register(authInit);
registry.register(authBlock);
registry.register(authButton);

export const resolver = new SimpleInteractionHandlerResolver(registry);
