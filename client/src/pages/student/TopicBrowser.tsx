import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { topicService } from '../../services/api';
import { useSemester } from '../../contexts/SemesterContext';
import { ThesisTopic } from '../../types';
import { Card, CardBody } from '../../components/common/Card';
import Button from '../../components/common/Button';
import Dropdown from '../../components/common/Dropdown';
import SemesterSelector from '../../components/common/SemesterSelector';
import RegistrationPeriodBanner from '../../components/common/RegistrationPeriodBanner';
import ApplicationModal from '../../components/student/ApplicationModal';
import TopicDetailModal from '../../components/student/TopicDetailModal';
import { getTopicAvailability } from '../../utils/topicAvailability';
import {
  Search,
  Mail,
  BookOpen,
  GraduationCap,
  Eye,
  AlertCircle,
  Users,
  Calendar,
  Building2,
  Tag,
  CheckCircle,
  XCircle,
  Lock,
} from 'lucide-react';

export default function TopicBrowser() {
  const { currentSemester, isRegistrationOpen } = useSemester();
  const [topics, setTopics] = useState<ThesisTopic[]>([]);
  const [filteredTopics, setFilteredTopics] = useState<ThesisTopic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState('');
  const [selectedTopic, setSelectedTopic] = useState<ThesisTopic | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [detailTopic, setDetailTopic] = useState<ThesisTopic | null>(null);

  const fetchTopics = async () => {
    try {
      setLoading(true);
      setError(null);
      // Fetch topics filtered by current semester if available
      const filters: { semesterId?: string } = {};
      if (currentSemester?.id) {
        filters.semesterId = currentSemester.id;
      }
      const response = await topicService.getAll(filters);
      setTopics(response.data);
      setFilteredTopics(response.data);
    } catch (err) {
      const errorMessage = 'Failed to load topics. Please try again later.';
      setError(errorMessage);
      toast.error(errorMessage);
      console.error('Failed to fetch topics:', err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch topics when semester changes
  useEffect(() => {
    fetchTopics();
  }, [currentSemester?.id]);

  useEffect(() => {
    let filtered = topics;

    if (searchTerm) {
      const search = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (t) =>
          t.titleVn?.toLowerCase().includes(search) ||
          t.titleEn?.toLowerCase().includes(search) ||
          t.description?.toLowerCase().includes(search) ||
          t.instructor?.fullName?.toLowerCase().includes(search) ||
          t.topicCode?.toLowerCase().includes(search)
      );
    }

    if (selectedDepartment) {
      filtered = filtered.filter((t) => t.department === selectedDepartment);
    }

    setFilteredTopics(filtered);
  }, [searchTerm, selectedDepartment, topics]);

  const departments = [...new Set(topics.map((t) => t.department).filter(Boolean))];

  const handleApply = (topic: ThesisTopic) => {
    setSelectedTopic(topic);
    setIsModalOpen(true);
  };

  const handleViewDetails = (topic: ThesisTopic) => {
    setDetailTopic(topic);
    setIsDetailModalOpen(true);
  };

  if (error && !loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center max-w-md">
          <div className="inline-flex items-center justify-center w-16 h-16 mb-4 bg-red-100 rounded-full">
            <AlertCircle className="w-8 h-8 text-red-600" strokeWidth={1.5} />
          </div>
          <h2 className="text-2xl font-semibold text-gray-900 mb-2">
            Unable to Load Topics
          </h2>
          <p className="text-gray-600 mb-6">{error}</p>
          <Button onClick={fetchTopics}>Try Again</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <SemesterSelector />
      </div>

      {/* Registration Period Banner */}
      <RegistrationPeriodBanner />

      {/* Search and Filters */}
      <Card>
        <CardBody>
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" strokeWidth={1.5} />
              <input
                type="text"
                placeholder="Search by title, instructor, code..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md"
              />
            </div>
            <Dropdown
              options={[
                { value: '', label: 'All Departments' },
                ...departments.map((dept) => ({ value: dept, label: dept })),
              ]}
              value={selectedDepartment}
              onChange={setSelectedDepartment}
              placeholder="All Departments"
              minWidth="200px"
            />
          </div>
        </CardBody>
      </Card>

      {/* Loading State */}
      {loading ? (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7C2946] mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading topics...</p>
        </div>
      ) : filteredTopics.length === 0 ? (
        <div className="text-center py-12">
          <BookOpen className="h-12 w-12 text-gray-400 mx-auto mb-4" strokeWidth={1.5} />
          <p className="text-gray-600">No topics found matching your criteria.</p>
          {(searchTerm || selectedDepartment) && (
            <Button
              onClick={() => {
                setSearchTerm('');
                setSelectedDepartment('');
              }}
              variant="secondary"
              className="mt-4"
            >
              Clear Filters
            </Button>
          )}
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm text-gray-600">
              Showing {filteredTopics.length} of {topics.length} topics
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {filteredTopics.map((topic) => {
              // Use centralized availability logic
              const availability = getTopicAvailability(topic, currentSemester, isRegistrationOpen);
              const availableSlots = Math.max(0, topic.maxStudents - topic.currentStudents);

              return (
                <Card key={topic.id} className="hover:shadow-lg transition-all duration-200 border-l-4 border-l-[#7C2946]">
                  <CardBody className="p-6">
                    <div className="flex flex-col lg:flex-row lg:items-start gap-6">
                      {/* Left Section: Main Info */}
                      <div className="flex-1 min-w-0">
                        {/* Header with Code and Status */}
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-center gap-3 flex-wrap">
                            <span className="px-3 py-1.5 bg-[#7C2946] text-white text-sm font-mono rounded-lg shadow-sm">
                              {topic.topicCode}
                            </span>
                            <span className="px-2.5 py-1 bg-gray-100 text-gray-700 text-xs rounded-md border border-gray-200">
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
                        <h3 className="text-lg text-gray-900 mb-2 line-clamp-2 leading-snug">
                          {topic.titleVn}
                        </h3>
                        {topic.titleEn && (
                          <p className="text-sm text-gray-500 italic mb-4 line-clamp-1">
                            {topic.titleEn}
                          </p>
                        )}

                        {/* Meta Information Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {/* Instructor */}
                          <div className="flex items-start space-x-2">
                            <GraduationCap className="h-4 w-4 text-[#7C2946] flex-shrink-0 mt-0.5" strokeWidth={1.5} />
                            <div className="min-w-0">
                              <p className="text-xs text-gray-500 mb-0.5">Instructor</p>
                              <p className="text-sm text-gray-900 truncate">
                                {topic.instructor?.fullName || 'N/A'}
                              </p>
                              {topic.instructor?.email && (
                                <a
                                  href={`mailto:${topic.instructor.email}`}
                                  className="text-xs text-[#7C2946] hover:underline flex items-center space-x-1 mt-0.5"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <Mail className="h-3 w-3" strokeWidth={1.5} />
                                  <span className="truncate">{topic.instructor.email}</span>
                                </a>
                              )}
                            </div>
                          </div>

                          {/* Department */}
                          <div className="flex items-start space-x-2">
                            <Building2 className="h-4 w-4 text-[#7C2946] flex-shrink-0 mt-0.5" strokeWidth={1.5} />
                            <div className="min-w-0">
                              <p className="text-xs text-gray-500 mb-0.5">Department</p>
                              <p className="text-sm text-gray-900 truncate">
                                {topic.department}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Program Types (if available) */}
                        {topic.programTypes && topic.programTypes.length > 0 && (
                          <div className="flex items-start space-x-2 mt-3">
                            <Tag className="h-4 w-4 text-[#7C2946] flex-shrink-0 mt-0.5" strokeWidth={1.5} />
                            <div className="min-w-0">
                              <p className="text-xs text-gray-500 mb-1">Eligible Programs</p>
                              <div className="flex flex-wrap gap-1.5">
                                {topic.programTypes.map((type) => (
                                  <span
                                    key={type}
                                    className="px-2 py-0.5 bg-[#7C2946]/10 text-[#7C2946] text-xs rounded border border-[#7C2946]/20"
                                  >
                                    {type}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}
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
                        <div className="flex lg:flex-col gap-2 lg:w-full">
                          <Button
                            onClick={() => handleApply(topic)}
                            disabled={!availability.canApply}
                            className="lg:w-full whitespace-nowrap"
                            title={availability.unavailabilityReason || 'Apply for this topic'}
                          >
                            Apply Now
                          </Button>
                          <button
                            onClick={() => handleViewDetails(topic)}
                            className="px-4 py-2 text-sm font-normal text-[#7C2946] hover:bg-[#7C2946]/5 border border-[#7C2946]/30 rounded-md transition-colors lg:w-full whitespace-nowrap"
                          >
                            View Details
                          </button>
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
