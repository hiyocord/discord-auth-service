import { SimpleInteractionHandlerRegistry, SimpleInteractionHandlerResolver } from "@hiyocord/discord-interaction-client";
import { InteractionType } from "discord-api-types/v10";
import authButton from "./auth-button";
import authInit from "./auth-init";

export const registry = new SimpleInteractionHandlerRegistry();
registry.register(InteractionType.ApplicationCommand, authInit);
registry.register(InteractionType.MessageComponent, authButton);

export const resolver = new SimpleInteractionHandlerResolver(registry);
