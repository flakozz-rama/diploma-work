package com.aigympro.backend.consultation;

import com.aigympro.backend.auth.UserEntity;
import com.aigympro.backend.auth.UserRepository;
import com.aigympro.backend.consultation.dto.ConsultationMessageCreateRequest;
import com.aigympro.backend.consultation.dto.ConsultationMessageResponse;
import com.aigympro.backend.consultation.dto.BookConsultationSlotRequest;
import com.aigympro.backend.consultation.dto.ConsultationActivityResponse;
import com.aigympro.backend.consultation.dto.ConsultationCreateRequest;
import com.aigympro.backend.consultation.dto.ConsultationResponse;
import com.aigympro.backend.consultation.dto.ConsultationSlotCreateRequest;
import com.aigympro.backend.consultation.dto.ConsultationSlotResponse;
import com.aigympro.backend.consultation.dto.ConsultationUpdateRequest;
import com.aigympro.backend.profile.ProfileEntity;
import com.aigympro.backend.profile.ProfileRepository;
import com.aigympro.backend.notify.NotifyService;
import com.aigympro.backend.i18n.LocalizedResponseStatusException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.UUID;

@Service
public class ConsultationService {

    private final ConsultationRepository consultationRepository;
    private final ConsultationMessageRepository consultationMessageRepository;
    private final ConsultationActivityRepository consultationActivityRepository;
    private final ConsultationSlotRepository consultationSlotRepository;
    private final UserRepository userRepository;
    private final ProfileRepository profileRepository;
    private final NotifyService notifyService;

    public ConsultationService(
        ConsultationRepository consultationRepository,
        ConsultationMessageRepository consultationMessageRepository,
        ConsultationActivityRepository consultationActivityRepository,
        ConsultationSlotRepository consultationSlotRepository,
        UserRepository userRepository,
        ProfileRepository profileRepository,
        NotifyService notifyService
    ) {
        this.consultationRepository = consultationRepository;
        this.consultationMessageRepository = consultationMessageRepository;
        this.consultationActivityRepository = consultationActivityRepository;
        this.consultationSlotRepository = consultationSlotRepository;
        this.userRepository = userRepository;
        this.profileRepository = profileRepository;
        this.notifyService = notifyService;
    }

    @Transactional(readOnly = true)
    public List<ConsultationResponse> getConsultations(UUID userId, List<String> roles) {
        boolean staffView = roles.contains("COACH") || roles.contains("SUPPORT") || roles.contains("ADMIN");
        List<ConsultationEntity> consultations = staffView
            ? consultationRepository.findAllWithUsersOrderByCreatedAtDesc()
            : consultationRepository.findByRequesterUserIdOrderByCreatedAtDesc(userId);

        return consultations.stream().map(this::toResponse).toList();
    }

    @Transactional
    public ConsultationResponse createConsultation(UUID userId, ConsultationCreateRequest request) {
        UserEntity requester = userRepository.findById(userId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.user_not_found"));

        ConsultationEntity consultation = new ConsultationEntity();
        consultation.setRequesterUser(requester);
        consultation.setCoachType(request.coachType());
        consultation.setPreferredFormat(request.preferredFormat());
        consultation.setGoal(request.goal());
        consultation.setNotes(request.notes());
        consultation.setAssignedRole("COACH");

        ConsultationEntity saved = consultationRepository.save(consultation);
        ConsultationMessageEntity initialMessage = new ConsultationMessageEntity();
        initialMessage.setConsultation(saved);
        initialMessage.setAuthorUser(requester);
        initialMessage.setAuthorRole("USER");
        initialMessage.setMessageText(request.notes() != null && !request.notes().isBlank() ? request.notes() : request.goal());
        consultationMessageRepository.save(initialMessage);
        createActivity(saved, requester, "USER", "REQUEST_CREATED", "Consultation request created");

        return toResponse(saved);
    }

    @Transactional
    public ConsultationResponse updateConsultation(UUID currentUserId, List<String> roles, UUID id, ConsultationUpdateRequest request) {
        ConsultationEntity consultation = consultationRepository.findByIdWithUsers(id)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.consultation_not_found"));

        boolean staffView = roles.contains("COACH") || roles.contains("SUPPORT") || roles.contains("ADMIN");
        boolean ownerView = consultation.getRequesterUser().getId().equals(currentUserId);

        if (!staffView && !ownerView) {
            throw new LocalizedResponseStatusException(HttpStatus.FORBIDDEN, "error.forbidden");
        }

        if (request.status() != null) {
            if (!staffView && !"CANCELLED".equalsIgnoreCase(request.status())) {
                throw new LocalizedResponseStatusException(HttpStatus.FORBIDDEN, "error.consultation_only_staff_change_status");
            }
            consultation.setStatus(request.status().toUpperCase());
            createActivity(
                consultation,
                currentUserId,
                resolveAuthorRole(roles),
                "STATUS_CHANGED",
                "Status changed to " + consultation.getStatus()
            );
        }

        if (request.assignedRole() != null) {
            if (!staffView) {
                throw new LocalizedResponseStatusException(HttpStatus.FORBIDDEN, "error.consultation_only_staff_assign_roles");
            }
            consultation.setAssignedRole(request.assignedRole().toUpperCase());
            createActivity(
                consultation,
                currentUserId,
                resolveAuthorRole(roles),
                "ROLE_ROUTED",
                "Consultation routed to " + consultation.getAssignedRole()
            );
        }

        if (request.assignedUserId() != null) {
            if (!staffView) {
                throw new LocalizedResponseStatusException(HttpStatus.FORBIDDEN, "error.consultation_only_staff_assign_consultations");
            }
            UserEntity assignedUser = userRepository.findById(request.assignedUserId())
                .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.assigned_user_not_found"));
            consultation.setAssignedUser(assignedUser);
            createActivity(
                consultation,
                currentUserId,
                resolveAuthorRole(roles),
                "ASSIGNED",
                "Consultation assigned to " + buildDisplayName(
                    profileRepository.findByUserId(assignedUser.getId()).orElse(null),
                    assignedUser.getEmail()
                )
            );
        }

        if (request.staffNotes() != null) {
            if (!staffView) {
                throw new LocalizedResponseStatusException(HttpStatus.FORBIDDEN, "error.consultation_only_staff_update_notes");
            }
            consultation.setStaffNotes(request.staffNotes());
            createActivity(
                consultation,
                currentUserId,
                resolveAuthorRole(roles),
                "STAFF_NOTE_UPDATED",
                "Internal staff notes updated"
            );
        }

        if (request.lastResponse() != null) {
            if (!staffView) {
                throw new LocalizedResponseStatusException(HttpStatus.FORBIDDEN, "error.consultation_only_staff_add_response");
            }
            consultation.setLastResponse(request.lastResponse());
        }

        if (request.scheduledFor() != null) {
            if (!staffView) {
                throw new LocalizedResponseStatusException(HttpStatus.FORBIDDEN, "error.consultation_only_staff_schedule");
            }
            consultation.setScheduledFor(request.scheduledFor());
            consultation.setStatus("SCHEDULED");
            createActivity(
                consultation,
                currentUserId,
                resolveAuthorRole(roles),
                "SCHEDULED",
                "Consultation scheduled for " + request.scheduledFor()
            );
        }

        return toResponse(consultationRepository.save(consultation));
    }

    @Transactional(readOnly = true)
    public List<ConsultationMessageResponse> getMessages(UUID currentUserId, List<String> roles, UUID consultationId) {
        ConsultationEntity consultation = consultationRepository.findByIdWithUsers(consultationId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.consultation_not_found"));
        ensureConsultationAccess(consultation, currentUserId, roles);

        return consultationMessageRepository.findByConsultationIdOrderByCreatedAtAsc(consultationId).stream()
            .map(this::toMessageResponse)
            .toList();
    }

    @Transactional
    public ConsultationMessageResponse createMessage(
        UUID currentUserId,
        List<String> roles,
        UUID consultationId,
        ConsultationMessageCreateRequest request
    ) {
        ConsultationEntity consultation = consultationRepository.findByIdWithUsers(consultationId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.consultation_not_found"));
        ensureConsultationAccess(consultation, currentUserId, roles);

        boolean hasText = request.messageText() != null && !request.messageText().isBlank();
        boolean hasAttachment = request.attachmentUrl() != null && !request.attachmentUrl().isBlank();
        if (!hasText && !hasAttachment) {
            throw new LocalizedResponseStatusException(HttpStatus.BAD_REQUEST, "error.message_text_or_attachment_required");
        }

        UserEntity author = userRepository.findById(currentUserId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.user_not_found"));

        ConsultationMessageEntity message = new ConsultationMessageEntity();
        message.setConsultation(consultation);
        message.setAuthorUser(author);
        message.setAuthorRole(resolveAuthorRole(roles));
        message.setMessageText(hasText ? request.messageText().trim() : null);
        message.setAttachmentUrl(hasAttachment ? request.attachmentUrl() : null);
        message.setAttachmentKey(request.attachmentKey());

        ConsultationMessageEntity saved = consultationMessageRepository.save(message);

        if (roles.contains("COACH") || roles.contains("SUPPORT") || roles.contains("ADMIN")) {
            consultation.setStatus("IN_PROGRESS");
            consultation.setLastResponse(saved.getMessageText());
            consultationRepository.save(consultation);
        }
        createActivity(
            consultation,
            author,
            resolveAuthorRole(roles),
            "MESSAGE_SENT",
            hasAttachment ? "Message sent with attachment" : "Message sent"
        );

        // Push notification (best-effort). Uses OneSignal external_id = user UUID.
        try {
            boolean staffAuthor = roles.contains("COACH") || roles.contains("SUPPORT") || roles.contains("ADMIN");
            UUID recipientUserId = staffAuthor
                ? consultation.getRequesterUser().getId()
                : (consultation.getAssignedUser() != null ? consultation.getAssignedUser().getId() : null);
            if (recipientUserId != null && !recipientUserId.equals(currentUserId)) {
                String title = "New consultation message";
                String body = hasText ? request.messageText().trim() : "Attachment";
                notifyService.pushToUserIds(
                    List.of(recipientUserId.toString()),
                    title,
                    body.length() > 120 ? body.substring(0, 120) + "…" : body,
                    java.util.Map.of("type", "consultation_message", "consultationId", consultationId.toString())
                );
            }
        } catch (Exception ignored) {
        }

        return toMessageResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<ConsultationActivityResponse> getActivity(UUID currentUserId, List<String> roles, UUID consultationId) {
        ConsultationEntity consultation = consultationRepository.findByIdWithUsers(consultationId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.consultation_not_found"));
        ensureConsultationAccess(consultation, currentUserId, roles);

        return consultationActivityRepository.findByConsultationIdOrderByCreatedAtAsc(consultationId).stream()
            .map(this::toActivityResponse)
            .toList();
    }

    @Transactional(readOnly = true)
    public List<ConsultationSlotResponse> getAvailableSlots(String coachType, java.time.OffsetDateTime from, java.time.OffsetDateTime to) {
        java.time.OffsetDateTime fromValue = from != null ? from : java.time.OffsetDateTime.now();
        java.time.OffsetDateTime toValue = to != null ? to : fromValue.plusDays(30);

        return consultationSlotRepository.findAvailableInRange(fromValue, toValue, coachType).stream()
            .map(this::toSlotResponse)
            .toList();
    }

    @Transactional
    public ConsultationSlotResponse createSlot(UUID currentUserId, List<String> roles, ConsultationSlotCreateRequest request) {
        if (!(roles.contains("COACH") || roles.contains("SUPPORT") || roles.contains("ADMIN"))) {
            throw new LocalizedResponseStatusException(HttpStatus.FORBIDDEN, "error.forbidden");
        }
        if (!request.endsAt().isAfter(request.startsAt())) {
            throw new LocalizedResponseStatusException(HttpStatus.BAD_REQUEST, "error.end_time_after_start_time");
        }

        UserEntity staffUser = userRepository.findById(currentUserId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.user_not_found"));

        ConsultationSlotEntity slot = new ConsultationSlotEntity();
        slot.setStaffUser(staffUser);
        slot.setStaffRole(resolveAuthorRole(roles));
        slot.setCoachType(request.coachType().trim().toLowerCase());
        slot.setPreferredFormat(request.preferredFormat().trim().toLowerCase());
        slot.setStartsAt(request.startsAt());
        slot.setEndsAt(request.endsAt());
        slot.setNotes(request.notes());
        slot.setStatus("AVAILABLE");

        return toSlotResponse(consultationSlotRepository.save(slot));
    }

    @Transactional
    public ConsultationResponse bookSlot(
        UUID currentUserId,
        List<String> roles,
        UUID consultationId,
        BookConsultationSlotRequest request
    ) {
        ConsultationEntity consultation = consultationRepository.findByIdWithUsers(consultationId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.consultation_not_found"));
        ensureConsultationAccess(consultation, currentUserId, roles);

        // If consultation already has a booked slot, free it first (reschedule flow).
        consultationSlotRepository.findBookedByConsultationId(consultationId).ifPresent(existing -> {
            existing.setStatus("AVAILABLE");
            existing.setReservedConsultation(null);
            consultationSlotRepository.save(existing);
        });

        ConsultationSlotEntity slot = consultationSlotRepository.findByIdWithDetails(request.slotId())
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.slot_not_found"));
        if (!"AVAILABLE".equalsIgnoreCase(slot.getStatus())) {
            throw new LocalizedResponseStatusException(HttpStatus.BAD_REQUEST, "error.slot_not_available");
        }
        if (!consultation.getCoachType().equalsIgnoreCase(slot.getCoachType())) {
            throw new LocalizedResponseStatusException(HttpStatus.BAD_REQUEST, "error.slot_type_mismatch");
        }

        slot.setStatus("BOOKED");
        slot.setReservedConsultation(consultation);
        consultation.setScheduledFor(slot.getStartsAt());
        consultation.setStatus("SCHEDULED");
        consultation.setAssignedRole(slot.getStaffRole());
        consultation.setAssignedUser(slot.getStaffUser());
        consultationRepository.save(consultation);
        consultationSlotRepository.save(slot);

        createActivity(
            consultation,
            currentUserId,
            resolveAuthorRole(roles),
            "SLOT_BOOKED",
            "Booked consultation slot for " + slot.getStartsAt()
        );

        // Email notifications (best-effort).
        try {
            notifyService.sendConsultationBookedEmail(
                consultation.getRequesterUser().getEmail(),
                slot.getStartsAt().toString(),
                "requester"
            );
        } catch (Exception ignored) {
        }
        try {
            if (slot.getStaffUser() != null) {
                notifyService.sendConsultationBookedEmail(
                    slot.getStaffUser().getEmail(),
                    slot.getStartsAt().toString(),
                    "staff"
                );
            }
        } catch (Exception ignored) {
        }

        // Push notifications (best-effort).
        try {
            notifyService.pushToUserIds(
                List.of(consultation.getRequesterUser().getId().toString()),
                "Consultation booked",
                "Scheduled for " + slot.getStartsAt(),
                java.util.Map.of("type", "consultation_booked", "consultationId", consultationId.toString())
            );
        } catch (Exception ignored) {
        }
        try {
            if (slot.getStaffUser() != null) {
                notifyService.pushToUserIds(
                    List.of(slot.getStaffUser().getId().toString()),
                    "New booking",
                    "Scheduled for " + slot.getStartsAt(),
                    java.util.Map.of("type", "consultation_booked", "consultationId", consultationId.toString())
                );
            }
        } catch (Exception ignored) {
        }

        return toResponse(consultation);
    }

    @Transactional
    public ConsultationResponse cancelBooking(UUID currentUserId, List<String> roles, UUID consultationId) {
        ConsultationEntity consultation = consultationRepository.findByIdWithUsers(consultationId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.consultation_not_found"));
        ensureConsultationAccess(consultation, currentUserId, roles);

        ConsultationSlotEntity slot = consultationSlotRepository.findBookedByConsultationId(consultationId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.BAD_REQUEST, "error.no_booking_to_cancel"));

        slot.setStatus("AVAILABLE");
        slot.setReservedConsultation(null);
        consultationSlotRepository.save(slot);

        consultation.setScheduledFor(null);
        consultation.setStatus("NEW");
        consultation.setAssignedUser(null);
        consultation.setAssignedRole("COACH");
        consultationRepository.save(consultation);

        createActivity(
            consultation,
            currentUserId,
            resolveAuthorRole(roles),
            "BOOKING_CANCELLED",
            "Consultation booking cancelled"
        );

        try {
            notifyService.sendConsultationCancelledEmail(consultation.getRequesterUser().getEmail(), "requester");
        } catch (Exception ignored) {
        }
        try {
            if (slot.getStaffUser() != null) {
                notifyService.sendConsultationCancelledEmail(slot.getStaffUser().getEmail(), "staff");
            }
        } catch (Exception ignored) {
        }

        try {
            notifyService.pushToUserIds(
                List.of(consultation.getRequesterUser().getId().toString()),
                "Booking cancelled",
                "Your consultation booking was cancelled",
                java.util.Map.of("type", "consultation_cancelled", "consultationId", consultationId.toString())
            );
        } catch (Exception ignored) {
        }
        try {
            if (slot.getStaffUser() != null) {
                notifyService.pushToUserIds(
                    List.of(slot.getStaffUser().getId().toString()),
                    "Booking cancelled",
                    "Consultation booking was cancelled",
                    java.util.Map.of("type", "consultation_cancelled", "consultationId", consultationId.toString())
                );
            }
        } catch (Exception ignored) {
        }

        return toResponse(consultation);
    }

    @Transactional(readOnly = true)
    public String buildCalendarInvite(UUID currentUserId, List<String> roles, UUID consultationId) {
        ConsultationEntity consultation = consultationRepository.findByIdWithUsers(consultationId)
            .orElseThrow(() -> new LocalizedResponseStatusException(HttpStatus.NOT_FOUND, "error.consultation_not_found"));
        ensureConsultationAccess(consultation, currentUserId, roles);

        OffsetDateTime start = consultation.getScheduledFor();
        if (start == null) {
            throw new LocalizedResponseStatusException(HttpStatus.BAD_REQUEST, "error.consultation_not_scheduled_yet");
        }

        OffsetDateTime end = consultationSlotRepository.findBookedByConsultationId(consultationId)
            .map(ConsultationSlotEntity::getEndsAt)
            .orElse(start.plusMinutes(30));

        String uid = consultationId + "@aigympro";
        String summary = "AI Gym Pro Consultation";
        String description = "Consultation booking in AI Gym Pro";

        return buildIcs(uid, summary, description, start, end);
    }

    private static String buildIcs(String uid, String summary, String description, OffsetDateTime start, OffsetDateTime end) {
        String dtStamp = formatUtc(OffsetDateTime.now());
        String dtStart = formatUtc(start);
        String dtEnd = formatUtc(end);

        String safeSummary = escapeIcsText(summary);
        String safeDesc = escapeIcsText(description);

        return "BEGIN:VCALENDAR\r\n" +
            "VERSION:2.0\r\n" +
            "PRODID:-//AI Gym Pro//EN\r\n" +
            "CALSCALE:GREGORIAN\r\n" +
            "METHOD:PUBLISH\r\n" +
            "BEGIN:VEVENT\r\n" +
            "UID:" + uid + "\r\n" +
            "DTSTAMP:" + dtStamp + "\r\n" +
            "DTSTART:" + dtStart + "\r\n" +
            "DTEND:" + dtEnd + "\r\n" +
            "SUMMARY:" + safeSummary + "\r\n" +
            "DESCRIPTION:" + safeDesc + "\r\n" +
            "END:VEVENT\r\n" +
            "END:VCALENDAR\r\n";
    }

    private static String formatUtc(OffsetDateTime value) {
        return value.withOffsetSameInstant(ZoneOffset.UTC)
            .format(DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss'Z'"));
    }

    private static String escapeIcsText(String value) {
        if (value == null) return "";
        return value
            .replace("\\", "\\\\")
            .replace("\r\n", "\\n")
            .replace("\n", "\\n")
            .replace(",", "\\,")
            .replace(";", "\\;");
    }

    private ConsultationResponse toResponse(ConsultationEntity consultation) {
        ProfileEntity requesterProfile = profileRepository.findByUserId(consultation.getRequesterUser().getId()).orElse(null);
        ProfileEntity assignedProfile = consultation.getAssignedUser() == null
            ? null
            : profileRepository.findByUserId(consultation.getAssignedUser().getId()).orElse(null);

        return new ConsultationResponse(
            consultation.getId(),
            consultation.getRequesterUser().getId(),
            consultation.getRequesterUser().getEmail(),
            buildDisplayName(requesterProfile, consultation.getRequesterUser().getEmail()),
            consultation.getAssignedUser() != null ? consultation.getAssignedUser().getId() : null,
            consultation.getAssignedUser() != null ? consultation.getAssignedUser().getEmail() : null,
            buildDisplayName(assignedProfile, consultation.getAssignedUser() != null ? consultation.getAssignedUser().getEmail() : null),
            consultation.getAssignedRole(),
            consultation.getCoachType(),
            consultation.getPreferredFormat(),
            consultation.getGoal(),
            consultation.getNotes(),
            consultation.getStaffNotes(),
            consultation.getLastResponse(),
            consultation.getStatus(),
            consultation.getScheduledFor(),
            consultation.getCreatedAt(),
            consultation.getUpdatedAt()
        );
    }

    private ConsultationMessageResponse toMessageResponse(ConsultationMessageEntity message) {
        ProfileEntity authorProfile = profileRepository.findByUserId(message.getAuthorUser().getId()).orElse(null);

        return new ConsultationMessageResponse(
            message.getId(),
            message.getConsultation().getId(),
            message.getAuthorUser().getId(),
            message.getAuthorUser().getEmail(),
            buildDisplayName(authorProfile, message.getAuthorUser().getEmail()),
            message.getAuthorRole(),
            message.getMessageText(),
            message.getAttachmentUrl(),
            message.getAttachmentKey(),
            message.getCreatedAt()
        );
    }

    private ConsultationActivityResponse toActivityResponse(ConsultationActivityEntity activity) {
        ProfileEntity actorProfile = activity.getActorUser() == null
            ? null
            : profileRepository.findByUserId(activity.getActorUser().getId()).orElse(null);
        return new ConsultationActivityResponse(
            activity.getId(),
            activity.getConsultation().getId(),
            activity.getActorUser() != null ? activity.getActorUser().getId() : null,
            buildDisplayName(actorProfile, activity.getActorUser() != null ? activity.getActorUser().getEmail() : "System"),
            activity.getActorRole(),
            activity.getActivityType(),
            activity.getDescription(),
            activity.getCreatedAt()
        );
    }

    private ConsultationSlotResponse toSlotResponse(ConsultationSlotEntity slot) {
        ProfileEntity staffProfile = slot.getStaffUser() == null
            ? null
            : profileRepository.findByUserId(slot.getStaffUser().getId()).orElse(null);
        return new ConsultationSlotResponse(
            slot.getId(),
            slot.getStaffUser() != null ? slot.getStaffUser().getId() : null,
            buildDisplayName(staffProfile, slot.getStaffUser() != null ? slot.getStaffUser().getEmail() : null),
            slot.getStaffRole(),
            slot.getCoachType(),
            slot.getPreferredFormat(),
            slot.getStatus(),
            slot.getReservedConsultation() != null ? slot.getReservedConsultation().getId() : null,
            slot.getNotes(),
            slot.getStartsAt(),
            slot.getEndsAt()
        );
    }

    private void createActivity(ConsultationEntity consultation, UUID actorUserId, String actorRole, String type, String description) {
        UserEntity actor = actorUserId == null ? null : userRepository.findById(actorUserId).orElse(null);
        createActivity(consultation, actor, actorRole, type, description);
    }

    private void createActivity(ConsultationEntity consultation, UserEntity actor, String actorRole, String type, String description) {
        ConsultationActivityEntity activity = new ConsultationActivityEntity();
        activity.setConsultation(consultation);
        activity.setActorUser(actor);
        activity.setActorRole(actorRole);
        activity.setActivityType(type);
        activity.setDescription(description);
        consultationActivityRepository.save(activity);
    }

    private void ensureConsultationAccess(ConsultationEntity consultation, UUID currentUserId, List<String> roles) {
        boolean staffView = roles.contains("COACH") || roles.contains("SUPPORT") || roles.contains("ADMIN");
        boolean ownerView = consultation.getRequesterUser().getId().equals(currentUserId);
        if (!staffView && !ownerView) {
            throw new LocalizedResponseStatusException(HttpStatus.FORBIDDEN, "error.forbidden");
        }
    }

    private String resolveAuthorRole(List<String> roles) {
        if (roles.contains("ADMIN")) return "ADMIN";
        if (roles.contains("SUPPORT")) return "SUPPORT";
        if (roles.contains("COACH")) return "COACH";
        return "USER";
    }

    private String buildDisplayName(ProfileEntity profile, String fallbackEmail) {
        if (profile != null) {
            String fullName = ((profile.getFirstName() == null ? "" : profile.getFirstName()) + " " +
                (profile.getLastName() == null ? "" : profile.getLastName())).trim();
            if (!fullName.isBlank()) {
                return fullName;
            }
        }

        return fallbackEmail;
    }
}
