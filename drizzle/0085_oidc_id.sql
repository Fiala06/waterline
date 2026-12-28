ALTER TABLE `users` ADD `oidc_id` text;--> statement-breakpoint
CREATE UNIQUE INDEX `users_oidc_id_unique` ON `users` (`oidc_id`);