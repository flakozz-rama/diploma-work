package com.aigympro.backend.storage;

import com.aigympro.backend.auth.AuthUtils;
import jakarta.validation.constraints.NotBlank;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/files")
public class StorageController {

    private final StorageService storageService;

    public StorageController(StorageService storageService) {
        this.storageService = storageService;
    }

    @PostMapping("/upload")
    public StorageService.FileUploadResponse upload(
        Authentication auth,
        @RequestParam("file") MultipartFile file,
        @RequestParam(value = "category", defaultValue = "misc") String category
    ) {
        return storageService.upload(file, AuthUtils.extractUserId(auth), category);
    }

    @PostMapping("/presign-upload")
    public StorageService.PresignedUrlResponse createPresignedUpload(
        Authentication auth,
        @RequestBody PresignUploadRequest request
    ) {
        return storageService.createPresignedUpload(
            AuthUtils.extractUserId(auth),
            request.category(),
            request.filename(),
            request.contentType()
        );
    }

    @GetMapping("/presign-download")
    public StorageService.PresignedUrlResponse createPresignedDownload(
        Authentication auth,
        @RequestParam("key") String key
    ) {
        AuthUtils.extractUserId(auth);
        return storageService.createPresignedDownload(key);
    }

    @PostMapping("/image/resize")
    public StorageService.FileUploadResponse createImageVariant(
        Authentication auth,
        @RequestBody ImageResizeRequest request
    ) {
        AuthUtils.extractUserId(auth);
        return storageService.createImageVariant(
            request.key(),
            request.maxWidth(),
            request.maxHeight(),
            request.force() != null && request.force()
        );
    }

    public record PresignUploadRequest(
        @NotBlank
        String filename,
        @NotBlank
        String contentType,
        String category
    ) {}

    public record ImageResizeRequest(
        @NotBlank
        String key,
        Integer maxWidth,
        Integer maxHeight,
        Boolean force
    ) {}
}
