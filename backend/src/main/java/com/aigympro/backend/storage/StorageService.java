package com.aigympro.backend.storage;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import software.amazon.awssdk.core.ResponseBytes;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.CreateBucketRequest;
import software.amazon.awssdk.services.s3.model.HeadBucketRequest;
import software.amazon.awssdk.services.s3.model.HeadObjectRequest;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest;
import software.amazon.awssdk.services.s3.presigner.model.PutObjectPresignRequest;

import javax.imageio.ImageIO;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.UUID;

@Service
public class StorageService {

    private final S3Client s3Client;
    private final S3Presigner s3Presigner;
    private final String bucket;
    private final String publicBaseUrl;
    private final long presignedExpirySeconds;

    public StorageService(
        S3Client s3Client,
        S3Presigner s3Presigner,
        @Value("${app.storage.bucket:aigympro-assets}") String bucket,
        @Value("${app.storage.public-base-url:http://localhost:9000/aigympro-assets}") String publicBaseUrl,
        @Value("${app.storage.presigned-expiry-seconds:900}") long presignedExpirySeconds
    ) {
        this.s3Client = s3Client;
        this.s3Presigner = s3Presigner;
        this.bucket = bucket;
        this.publicBaseUrl = publicBaseUrl.endsWith("/") ? publicBaseUrl.substring(0, publicBaseUrl.length() - 1) : publicBaseUrl;
        this.presignedExpirySeconds = presignedExpirySeconds;
    }

    public FileUploadResponse upload(MultipartFile file, UUID userId, String category) {
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "error.file_required");
        }

        ensureBucketExists();

        String safeCategory = sanitizeCategory(category);
        String extension = extractExtension(file.getOriginalFilename());
        String datePrefix = OffsetDateTime.now().format(DateTimeFormatter.ofPattern("yyyy/MM", Locale.US));
        String key = userId + "/" + safeCategory + "/" + datePrefix + "/" + UUID.randomUUID() + extension;

        try {
            PutObjectRequest putObjectRequest = PutObjectRequest.builder()
                .bucket(bucket)
                .key(key)
                .contentType(file.getContentType())
                .build();

            s3Client.putObject(putObjectRequest, RequestBody.fromBytes(file.getBytes()));
            return new FileUploadResponse(key, publicBaseUrl + "/" + key, file.getContentType(), file.getSize());
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "error.failed_to_read_file");
        }
    }

    public PresignedUrlResponse createPresignedUpload(UUID userId, String category, String filename, String contentType) {
        ensureBucketExists();
        String safeCategory = sanitizeCategory(category);
        String extension = extractExtension(filename);
        String datePrefix = OffsetDateTime.now().format(DateTimeFormatter.ofPattern("yyyy/MM", Locale.US));
        String key = userId + "/" + safeCategory + "/" + datePrefix + "/" + UUID.randomUUID() + extension;

        PutObjectRequest objectRequest = PutObjectRequest.builder()
            .bucket(bucket)
            .key(key)
            .contentType(contentType)
            .build();

        PutObjectPresignRequest presignRequest = PutObjectPresignRequest.builder()
            .signatureDuration(Duration.ofSeconds(presignedExpirySeconds))
            .putObjectRequest(objectRequest)
            .build();

        String url = s3Presigner.presignPutObject(presignRequest).url().toString();
        return new PresignedUrlResponse(key, url, publicBaseUrl + "/" + key, presignedExpirySeconds);
    }

    public PresignedUrlResponse createPresignedDownload(String key) {
        ensureBucketExists();
        GetObjectRequest objectRequest = GetObjectRequest.builder()
            .bucket(bucket)
            .key(key)
            .build();

        GetObjectPresignRequest presignRequest = GetObjectPresignRequest.builder()
            .signatureDuration(Duration.ofSeconds(presignedExpirySeconds))
            .getObjectRequest(objectRequest)
            .build();

        String url = s3Presigner.presignGetObject(presignRequest).url().toString();
        return new PresignedUrlResponse(key, url, publicBaseUrl + "/" + key, presignedExpirySeconds);
    }

    public FileUploadResponse createImageVariant(String key, Integer maxWidth, Integer maxHeight, boolean force) {
        if (key == null || key.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "error.key_required");
        }
        if ((maxWidth == null || maxWidth <= 0) && (maxHeight == null || maxHeight <= 0)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "error.max_width_or_height_required");
        }

        ensureBucketExists();

        String extension = extractExtension(key).toLowerCase(Locale.ROOT);
        boolean png = ".png".equals(extension);
        boolean jpeg = ".jpg".equals(extension) || ".jpeg".equals(extension);
        if (!png && !jpeg) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "error.unsupported_image_type");
        }

        String outputExt = png ? ".png" : ".jpg";
        String outputContentType = png ? "image/png" : "image/jpeg";

        String baseKey = key.substring(0, key.length() - extension.length());
        String w = (maxWidth != null && maxWidth > 0) ? String.valueOf(maxWidth) : "auto";
        String h = (maxHeight != null && maxHeight > 0) ? String.valueOf(maxHeight) : "auto";
        String variantKey = baseKey + "/variants/fit_" + w + "x" + h + outputExt;

        if (!force) {
            try {
                s3Client.headObject(HeadObjectRequest.builder().bucket(bucket).key(variantKey).build());
                return new FileUploadResponse(variantKey, publicBaseUrl + "/" + variantKey, outputContentType, 0);
            } catch (RuntimeException ignored) {
                // Variant does not exist.
            }
        }

        ResponseBytes<GetObjectResponse> objectBytes;
        try {
            objectBytes = s3Client.getObjectAsBytes(GetObjectRequest.builder().bucket(bucket).key(key).build());
        } catch (RuntimeException e) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "error.source_image_not_found");
        }

        BufferedImage input;
        try {
            input = ImageIO.read(new ByteArrayInputStream(objectBytes.asByteArray()));
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "error.invalid_image");
        }
        if (input == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "error.invalid_image");
        }

        int targetWidth;
        int targetHeight;
        int inW = input.getWidth();
        int inH = input.getHeight();

        if (maxWidth != null && maxWidth > 0 && maxHeight != null && maxHeight > 0) {
            double ratio = Math.min((double) maxWidth / inW, (double) maxHeight / inH);
            ratio = Math.min(1.0, ratio);
            targetWidth = Math.max(1, (int) Math.round(inW * ratio));
            targetHeight = Math.max(1, (int) Math.round(inH * ratio));
        } else if (maxWidth != null && maxWidth > 0) {
            double ratio = Math.min(1.0, (double) maxWidth / inW);
            targetWidth = Math.max(1, (int) Math.round(inW * ratio));
            targetHeight = Math.max(1, (int) Math.round(inH * ratio));
        } else {
            double ratio = Math.min(1.0, (double) maxHeight / inH);
            targetWidth = Math.max(1, (int) Math.round(inW * ratio));
            targetHeight = Math.max(1, (int) Math.round(inH * ratio));
        }

        BufferedImage output = new BufferedImage(
            targetWidth,
            targetHeight,
            png ? BufferedImage.TYPE_INT_ARGB : BufferedImage.TYPE_INT_RGB
        );

        Graphics2D g2 = output.createGraphics();
        g2.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
        g2.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
        g2.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g2.drawImage(input, 0, 0, targetWidth, targetHeight, null);
        g2.dispose();

        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        try {
            boolean wrote = ImageIO.write(output, png ? "png" : "jpeg", baos);
            if (!wrote) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "error.image_format_not_supported");
            }
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "error.failed_to_resize_image");
        }
        byte[] bytes = baos.toByteArray();

        PutObjectRequest putObjectRequest = PutObjectRequest.builder()
            .bucket(bucket)
            .key(variantKey)
            .contentType(outputContentType)
            .cacheControl("public, max-age=31536000, immutable")
            .build();
        s3Client.putObject(putObjectRequest, RequestBody.fromBytes(bytes));

        return new FileUploadResponse(variantKey, publicBaseUrl + "/" + variantKey, outputContentType, bytes.length);
    }

    public void deleteObject(String key) {
        if (key == null || key.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "error.key_required");
        }
        ensureBucketExists();
        try {
            s3Client.deleteObject(DeleteObjectRequest.builder().bucket(bucket).key(key).build());
        } catch (RuntimeException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "error.failed_to_delete_object");
        }
    }

    private void ensureBucketExists() {
        try {
            s3Client.headBucket(HeadBucketRequest.builder().bucket(bucket).build());
        } catch (RuntimeException e) {
            try {
                s3Client.createBucket(CreateBucketRequest.builder().bucket(bucket).build());
            } catch (Exception ignored) {
                // Ignore creation race if bucket already exists.
            }
        }
    }

    private String sanitizeCategory(String category) {
        if (category == null || category.isBlank()) {
            return "misc";
        }
        return category.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9\\-_/]", "-");
    }

    private String extractExtension(String originalFilename) {
        if (originalFilename == null) {
            return "";
        }
        int idx = originalFilename.lastIndexOf('.');
        if (idx < 0) {
            return "";
        }
        return originalFilename.substring(idx);
    }

    public record FileUploadResponse(
        String key,
        String url,
        String contentType,
        long size
    ) {}

    public record PresignedUrlResponse(
        String key,
        String url,
        String publicUrl,
        long expiresInSeconds
    ) {}
}
