-- Add WATCHMAN role (skip if already present)
DO $$ BEGIN
  ALTER TYPE "Role" ADD VALUE 'WATCHMAN';
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Staff ↔ dormitory many-to-many
CREATE TABLE IF NOT EXISTS "_StaffDormitories" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "_StaffDormitories_AB_unique" ON "_StaffDormitories"("A", "B");
CREATE INDEX IF NOT EXISTS "_StaffDormitories_B_index" ON "_StaffDormitories"("B");

DO $$ BEGIN
  ALTER TABLE "_StaffDormitories" ADD CONSTRAINT "_StaffDormitories_A_fkey" FOREIGN KEY ("A") REFERENCES "dormitories"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "_StaffDormitories" ADD CONSTRAINT "_StaffDormitories_B_fkey" FOREIGN KEY ("B") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
