import { SimpleInteractionHandlerRegistry, SimpleInteractionHandlerResolver } from "@hiyocord/discord-interaction-client";
import { InteractionType } from "discord-api-types/v10";
import authInit from "./auth-init";

export const registry = new SimpleInteractionHandlerRegistry();
registry.register(InteractionType.ApplicationCommand, authInit);

export const resolver = new SimpleInteractionHandlerResolver(registry);
