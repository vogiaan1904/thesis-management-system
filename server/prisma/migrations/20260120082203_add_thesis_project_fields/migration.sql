-- AlterTable
ALTER TABLE "registrations" ADD COLUMN     "teamMember2Id" TEXT,
ADD COLUMN     "teamMember2Name" TEXT,
ADD COLUMN     "thesisGoals" TEXT,
ADD COLUMN     "thesisRequirements" TEXT,
ADD COLUMN     "thesisTitle" TEXT;

-- AlterTable
ALTER TABLE "theses" ADD COLUMN     "agreedRequirements" TEXT,
ADD COLUMN     "goals" TEXT,
ADD COLUMN     "teamMemberId" TEXT,
ADD COLUMN     "teamMemberName" TEXT,
ADD COLUMN     "thesisTitle" TEXT;
