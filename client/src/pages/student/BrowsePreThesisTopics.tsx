import { useState, useMemo } from 'react';
import Spinner from '../../components/common/Spinner';
import { usePeriod } from '../../contexts/PeriodContext';
import { useSetNavbarInfo } from '../../contexts/NavbarInfoContext';
import { useTopics } from '../../hooks';
import { useDomains } from '../../hooks/useDomains';
import { PreThesisTopic } from '../../types';
import { Card, CardBody } from '../../components/common/Card';
import Button from '../../components/common/Button';
import Dropdown from '../../components/common/Dropdown';

import RegistrationPeriodBanner from '../../components/common/RegistrationPeriodBanner';
import ApplicationModal from '../../components/student/ApplicationModal';
import TopicDetailModal from '../../components/student/TopicDetailModal';
import { getTopicAvailability } from '../../utils/topicAvailability';
import {
  Search,
  Mail,
  BookOpen,
  GraduationCap,
  AlertCircle,
  Users,
  Globe,
  CheckCircle,
  XCircle,
  Lock,
  X,
} from 'lucide-react';

export default function BrowsePreThesisTopics() {
  const { currentPeriod, isRegistrationOpen } = usePeriod();

  useSetNavbarInfo('Pre-Thesis Topics', (
    <div className="space-y-4">
      <p>Browse available topics published by instructors for the current semester. Each topic shows slot availability, type, and instructor details.</p>
      <div>
        <p className="text-xs font-semibold text-gray-900 mb-1.5">Application flow</p>
        <ol className="list-decimal list-inside space-y-1 text-xs text-gray-500">
          <li>Find a topic and click to view details</li>
          <li>Submit your application (with optional motivation letter)</li>
          <li>Wait for instructor to accept or deny during the Review period</li>
          <li>After acceptance, admin verifies your EDUSoft enrollment</li>
          <li>Once verified, your pre-thesis work record is created</li>
        </ol>
      </div>
      <div>
        <p className="text-xs font-semibold text-gray-900 mb-1.5">Rules</p>
        <ul className="list-disc list-inside space-y-1 text-xs text-gray-500">
          <li>You can only apply during the Registration period</li>
          <li>Maximum number of concurrent applications is set per semester</li>
          <li>Topics marked "Full" have no available slots</li>
          <li>You cannot apply to the same topic twice</li>
        </ul>
      </div>
      <div className="pt-2 border-t border-gray-100">
        <p className="text-xs font-semibold text-gray-400 mb-1">Note</p>
        <p className="text-xs text-gray-500">These topics are for the Pre-thesis course only. For Thesis projects, your instructor will create a project and assign you directly.</p>
      </div>
    </div>
  ));
  const [searchTerm, setSearchTerm] = useState('');
  const [domainFilter, setDomainFilter] = useState('');
  const [selectedTopic, setSelectedTopic] = useState<PreThesisTopic | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [detailTopic, setDetailTopic] = useState<PreThesisTopic | null>(null);

  // Use React Query hook for topics - automatically caches and deduplicates
  const { data: topics = [], isLoading: loading, error, refetch: fetchTopics } = useTopics({
    periodId: currentPeriod?.id,
  });

  // Fetch domains for filter dropdown
  const { data: domainsResponse } = useDomains({ limit: 100 });
  const domains = domainsResponse?.data ?? [];

  const domainOptions = useMemo(() => [
    { value: '', label: 'All Domains' },
    ...domains
      .filter((d) => d.isActive)
      .map((d) => ({ value: d.id, label: d.name })),
  ], [domains]);

  // Filter topics locally based on search and domain
  const filteredTopics = useMemo(() => {
    let filtered = topics;

    if (searchTerm) {
      const search = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (t) =>
          t.title?.toLowerCase().includes(search) ||
          t.description?.toLowerCase().includes(search) ||
          t.instructor?.fullName?.toLowerCase().includes(search) ||
          t.topicCode?.toLowerCase().includes(search) ||
          t.domains?.some((d: { id: string; name: string }) => d.name.toLowerCase().includes(search))
      );
    }

    if (domainFilter) {
      filtered = filtered.filter(
        (t) => t.domains?.some((d: { id: string; name: string }) => d.id === domainFilter)
      );
    }

    return filtered;
  }, [searchTerm, domainFilter, topics]);

  const hasFilters = searchTerm || domainFilter;

  const handleApply = (topic: PreThesisTopic) => {
    setSelectedTopic(topic);
    setIsModalOpen(true);
  };

  const handleViewDetails = (topic: PreThesisTopic) => {
    setDetailTopic(topic);
    setIsDetailModalOpen(true);
  };

  if (error && !loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center max-w-md">
          <div className="inline-flex items-center justify-center w-12 h-12 mb-4 bg-red-100 rounded-full">
            <AlertCircle className="w-8 h-8 text-red-600" strokeWidth={1.5} />
          </div>
          <h2 className="text-2xl font-semibold text-gray-900 mb-2">
            Unable to Load Topics
          </h2>
          <p className="text-gray-600 mb-6">Failed to load topics. Please try again later.</p>
          <Button onClick={() => fetchTopics()}>Try Again</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <div className="bg-white rounded-lg shadow-sm px-4 py-3">
        {/* Status + count summary strip — left-aligned, above filters */}
        {(currentPeriod || (!loading && topics.length > 0)) && (
          <div className="flex items-center gap-2 pb-2 mb-2 border-b border-gray-100">
            <RegistrationPeriodBanner inline />
            {!loading && topics.length > 0 && (
              <>
                {currentPeriod && <span className="text-gray-300 text-xs">·</span>}
                <span className="text-xs text-gray-500">
                  <span className="tabular-nums font-medium text-gray-700">{filteredTopics.length}</span>
                  {' '}of{' '}
                  <span className="tabular-nums font-medium text-gray-700">{topics.length}</span>
                  {' '}topic{topics.length !== 1 ? 's' : ''}
                </span>
              </>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
            <input
              type="text"
              placeholder="Search by title, code, instructor, or domain..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
            />
          </div>
          <Dropdown
            options={domainOptions}
            value={domainFilter}
            onChange={setDomainFilter}
            placeholder="All Domains"
            minWidth="180px"
          />
          {hasFilters && (
            <button
              onClick={() => { setSearchTerm(''); setDomainFilter(''); }}
              className="flex items-center space-x-1 text-xs text-gray-500 hover:text-[#7C2946] px-2 py-2 rounded-md hover:bg-gray-50 transition-colors"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* Loading State */}
      {loading ? (
        <div className="bg-white rounded-lg shadow-sm p-8 text-center">
          <Spinner size="md" className="mx-auto" />
          <p className="mt-3 text-sm text-gray-500">Loading topics...</p>
        </div>
      ) : filteredTopics.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm p-8 text-center">
          <BookOpen className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
          <p className="text-sm text-gray-600">No topics found matching your criteria.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4">
            {filteredTopics.map((topic) => {
              // Use centralized availability logic
              const availability = getTopicAvailability(topic, currentPeriod, isRegistrationOpen);
              const availableSlots = Math.max(0, topic.maxStudents - topic.currentStudents);
              // Global "registration closed" is already announced once by the banner above — when
              // it applies, drop the dead Apply button and let View Details be the primary action.
              // Per-card FULL / INACTIVE keeps Apply visible-but-disabled on that card.
              const registrationClosed = availability.effectiveStatus === 'SEMESTER_CLOSED';

              return (
                <Card key={topic.id} className="hover:shadow-md transition-all duration-200">
                  <CardBody className="p-5">
                    <div className="flex flex-col lg:flex-row lg:items-start gap-6">
                      {/* Left Section: Main Info */}
                      <div className="flex-1 min-w-0">
                        {/* Header with Code and Status */}
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-center gap-3 flex-wrap">
                            <span className="px-2 py-0.5 bg-[#7C2946] text-white text-xs font-medium rounded-md">
                              {topic.topicCode}
                            </span>
                            <span className="px-2 py-0.5 bg-gray-100 text-gray-700 text-xs rounded-md">
                              {topic.topicType}
                            </span>
                            {/* Status badge based on effective availability */}
                            {availability.effectiveStatus === 'AVAILABLE' && (
              <span className="flex items-center space-x-1 px-2.5 py-1 bg-green-50 text-green-700 text-xs rounded-md border border-green-200">
                                <CheckCircle className="h-3 w-3" strokeWidth={1.5} />
                                <span>Available</span>
                              </span>
                            )}
                            {availability.effectiveStatus === 'FULL' && (
                              <span className="flex items-center space-x-1 px-2.5 py-1 bg-red-50 text-red-700 text-xs rounded-md border border-red-200">
                                <XCircle className="h-3 w-3" strokeWidth={1.5} />
                                <span>Full</span>
                              </span>
                            )}
                            {availability.effectiveStatus === 'SEMESTER_CLOSED' && (
                              <span className="flex items-center space-x-1 px-2.5 py-1 bg-orange-50 text-orange-700 text-xs rounded-md border border-orange-200">
                                <Lock className="h-3 w-3" strokeWidth={1.5} />
                                <span>Closed</span>
                              </span>
                            )}
                            {availability.effectiveStatus === 'INACTIVE' && (
                              <span className="flex items-center space-x-1 px-2.5 py-1 bg-gray-50 text-gray-700 text-xs rounded-md border border-gray-200">
                                <XCircle className="h-3 w-3" strokeWidth={1.5} />
                                <span>Inactive</span>
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Title */}
                        <h3 className="text-lg font-semibold text-gray-900 mb-2 line-clamp-2 leading-snug">
                          {topic.title}
                        </h3>

                        {/* Description */}
                        {topic.description && (
                          <p className="text-sm text-gray-600 line-clamp-2 leading-relaxed mb-3">
                            {topic.description}
                          </p>
                        )}

                        {/* Research Domains */}
                        {topic.domains && topic.domains.length > 0 && (
                          <div className="flex items-center gap-1.5 flex-wrap mb-3">
                            <Globe className="h-3 w-3 text-gray-400" strokeWidth={1.5} />
                            {topic.domains.map((d: { id: string; name: string }) => (
                              <span key={d.id} className="inline-block px-1.5 py-0.5 text-[11px] font-medium rounded bg-gray-100 text-gray-600">
                                {d.name}
                              </span>
                            ))}
                          </div>
                        )}

                        {/* Instructor + Eligible Programs */}
                        <div className="flex items-start gap-4 flex-wrap">
                          <div className="flex items-center space-x-2">
                            <GraduationCap className="h-4 w-4 text-[#7C2946] flex-shrink-0" strokeWidth={1.5} />
                            <div className="flex items-center gap-2 min-w-0">
                              <p className="text-sm text-gray-900 truncate">
                                {topic.instructor?.fullName || 'N/A'}
                              </p>
                              {topic.instructor?.email && (
                                <a
                                  href={`mailto:${topic.instructor.email}`}
                                  className="text-xs text-[#7C2946] hover:underline flex items-center space-x-1"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <Mail className="h-3 w-3" strokeWidth={1.5} />
                                  <span className="truncate">{topic.instructor.email}</span>
                                </a>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Right Section: Slots & Actions */}
                      <div className="flex lg:flex-col items-center lg:items-center justify-between lg:justify-start gap-4 lg:gap-3 pt-2 lg:pt-0 border-t lg:border-t-0 lg:border-l lg:pl-6 border-gray-100">
                        {/* Slots Display */}
                        <div className="text-center lg:mb-2">
                          <div className="flex items-center justify-center space-x-2 mb-1.5">
                            <Users className="h-4 w-4 text-gray-400" strokeWidth={1.5} />
                            <span className="text-xs text-gray-500 uppercase tracking-wide">Slots</span>
                          </div>
                          <div className={`text-3xl font-bold ${
                            availability.showAsAvailable ? 'text-[#7C2946]' : 'text-gray-400'
                          }`}>
                            {availableSlots}
                          </div>
                          <p className="text-xs text-gray-500 mt-0.5">
                            of {topic.maxStudents} available
                          </p>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex lg:flex-col gap-2">
                          {registrationClosed ? (
                            <Button
                              onClick={() => handleViewDetails(topic)}
                              className="whitespace-nowrap"
                            >
                              View Details
                            </Button>
                          ) : (
                            <>
                              <Button
                                onClick={() => handleApply(topic)}
                                disabled={!availability.canApply}
                                className="whitespace-nowrap"
                                title={availability.unavailabilityReason || 'Apply for this topic'}
                              >
                                Apply Now
                              </Button>
                              <Button
                                variant="secondary"
                                onClick={() => handleViewDetails(topic)}
                                className="whitespace-nowrap"
                              >
                                View Details
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </CardBody>
                </Card>
              );
            })}
          </div>
        </>
      )}

      {/* Application Modal */}
      {isModalOpen && selectedTopic && (
        <ApplicationModal
          topic={selectedTopic}
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedTopic(null);
          }}
        />
      )}

      {/* Detail Modal */}
      {isDetailModalOpen && detailTopic && (
        <TopicDetailModal
          topic={detailTopic}
          isOpen={isDetailModalOpen}
          onClose={() => {
            setIsDetailModalOpen(false);
            setDetailTopic(null);
          }}
          onApply={() => {
            setIsDetailModalOpen(false);
            handleApply(detailTopic);
          }}
        />
      )}
    </div>
  );
}
