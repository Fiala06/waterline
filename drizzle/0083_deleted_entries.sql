CREATE TABLE `deleted_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`tank_id` text NOT NULL,
	`kind` text NOT NULL,
	`deleted_by` text NOT NULL,
	`deleted_at` text NOT NULL,
	`snapshot` text NOT NULL,
	FOREIGN KEY (`tank_id`) REFERENCES `tanks`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `deleted_entries_at` ON `deleted_entries` (`deleted_at`);