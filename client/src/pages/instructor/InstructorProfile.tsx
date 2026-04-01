import { useState } from "react";
import PageHeader from "../../components/common/PageHeader";
import Button from "../../components/common/Button";
import EditProfileModal from "../../components/instructor/EditProfileModal";
import { useInstructorProfile } from "../../hooks/useInstructors";
import { Mail, GraduationCap, Globe, Pencil } from "lucide-react";

export default function InstructorProfile() {
  const [isEditOpen, setIsEditOpen] = useState(false);
  const { data: profile, isLoading } = useInstructorProfile();

  if (isLoading) {
    return (
      <div className="space-y-4">
        <PageHeader title="My Profile" />
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7C2946]"></div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="space-y-4">
        <PageHeader title="My Profile" />
        <div className="bg-white rounded-lg shadow-sm p-8 text-center">
          <p className="text-sm text-gray-600">Profile not found.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader title="My Profile">
        <Button onClick={() => setIsEditOpen(true)}>
          <Pencil className="h-3.5 w-3.5 mr-1.5" strokeWidth={1.5} />
          Edit Profile
        </Button>
      </PageHeader>

      <div className="max-w-4xl mx-auto space-y-4">
        {/* Basic Info Card */}
        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-start gap-4">
            <div className="h-14 w-14 rounded-full bg-[#7C2946]/10 flex items-center justify-center flex-shrink-0">
              <span className="text-lg font-semibold text-[#7C2946]">
                {profile.fullName
                  .split(" ")
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join("")
                  .toUpperCase()}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                {profile.academicTitle && (
                  <span className="text-sm text-gray-500">
                    {profile.academicTitle}
                  </span>
                )}
                <h2 className="text-lg font-semibold text-gray-900">
                  {profile.fullName}
                </h2>
              </div>
              <p className="text-sm text-gray-500 mt-0.5">{profile.userId}</p>

              <div className="flex flex-wrap gap-x-5 gap-y-2 mt-3">
                <div className="flex items-center gap-1.5 text-sm text-gray-600">
                  <Mail
                    className="h-3.5 w-3.5 text-gray-400"
                    strokeWidth={1.5}
                  />
                  {profile.email}
                </div>
                {profile.academicTitle && (
                  <div className="flex items-center gap-1.5 text-sm text-gray-600">
                    <GraduationCap
                      className="h-3.5 w-3.5 text-gray-400"
                      strokeWidth={1.5}
                    />
                    {profile.academicTitle}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Research Domains Card */}
        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-center gap-2 mb-4">
            <Globe
              className="h-4 w-4 text-gray-500"
              strokeWidth={1.5}
            />
            <h3 className="text-sm font-semibold text-gray-900">
              Research Domains
            </h3>
          </div>

          {profile.domains.length === 0 ? (
            <div className="py-4 text-center">
              <Globe
                className="h-10 w-10 text-gray-300 mx-auto mb-2"
                strokeWidth={1.5}
              />
              <p className="text-sm text-gray-600">
                No research domains selected yet.
              </p>
              <button
                onClick={() => setIsEditOpen(true)}
                className="text-xs font-medium text-[#7C2946] hover:text-[#631d38] mt-2 inline-block transition-colors"
              >
                Add domains
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {profile.domains.map((domain) => (
                <span
                  key={domain.id}
                  className="inline-flex items-center px-3 py-1.5 rounded-md bg-[#7C2946]/10 text-sm text-[#7C2946]"
                >
                  {domain.name}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <EditProfileModal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        profile={profile}
      />
    </div>
  );
}
