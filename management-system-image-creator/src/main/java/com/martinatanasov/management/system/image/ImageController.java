package com.martinatanasov.management.system.image;

import com.martinatanasov.management.system.limiter.TokensResponseDto;
import com.martinatanasov.management.system.limiter.UserLimiterService;
import jakarta.validation.Valid;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.UncheckedIOException;

@RestController
@RequiredArgsConstructor(access = AccessLevel.PACKAGE)
class ImageController {

    private final UserLimiterService userLimiterService;
    private final ImageService imageService;

    @GetMapping("/images/get-remaining-tokens/{userId}")
    public ResponseEntity<TokensResponseDto> getRemainingTokens(@PathVariable String userId) {
        if (isUserIdValid(userId)) {
            long remainingTokens = userLimiterService.getRemainingTokens(userId);
            return ResponseEntity.ok().body(new TokensResponseDto(remainingTokens));
        }
        return ResponseEntity.badRequest().build();
    }

    @PostMapping(value = "/images/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ImageDto> uploadUnmodifiedImage(
            @RequestParam("file") MultipartFile file,
            @RequestHeader("User-Id") String userId) {
        if (isFileValid(file) || !isUserIdValid(userId)) {
            return ResponseEntity.badRequest().build();
        }
        byte[] data;
        try {
            data = file.getBytes();
        } catch (IOException e) {
            throw new UncheckedIOException("Cannot read uploaded file", e);
        }
        ImageResult result = imageService.saveImage(userId, file.getOriginalFilename(), data);
        return handleImageResponse(result);
    }

    @GetMapping("/images/{imageId}")
    public ResponseEntity<byte[]> getImage(@PathVariable String imageId) {
        if (isImageIdValid(imageId)) {
            return ResponseEntity.badRequest().build();
        }
        byte[] data = imageService.getImage(imageId);
        ImageFormat format = ImageFormat.detect(data);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("image/" + format.extension()))
                .body(data);
    }

    @DeleteMapping("/images/{imageId}")
    public ResponseEntity<Void> deleteImage(@PathVariable String imageId) {
        if (isImageIdValid(imageId)) {
            return ResponseEntity.badRequest().build();
        }
        imageService.deleteImage(imageId);
        return ResponseEntity.ok().build();
    }

    @PutMapping("/images/{imageId}")
    public ResponseEntity<ImageDto> updateImage(
            @PathVariable String imageId,
            @RequestParam("file") MultipartFile file,
            @RequestHeader("User-Id") String userId) {
        if (isFileValid(file) || isImageIdValid(imageId)) {
            return ResponseEntity.badRequest().build();
        }
        byte[] data;
        try {
            data = file.getBytes();
        } catch (IOException e) {
            throw new UncheckedIOException("Cannot read uploaded file", e);
        }
        ImageResult result = imageService.saveImage(userId, file.getOriginalFilename(), data);
        if (result instanceof ImageResult.Success success) {
            imageService.deleteImage(imageId);
            return ResponseEntity.ok().body(success.imageDto());
        }
        return ResponseEntity.badRequest().build();
    }

    @PostMapping("/images/convert")
    public ResponseEntity<ImageDto> convertImage(
            @Valid @RequestBody ImageConvertDto payload,
            @RequestHeader("User-Id") String userId) {
        if (!isUserIdValid(userId)) {
            return ResponseEntity.badRequest().build();
        }
        ImageResult result = imageService.convertImage(userId, payload.imageId(), payload.imageFormat().toString());
        return handleImageResponse(result);
    }

    //Todo images per user
    @GetMapping("/images")
    public ResponseEntity<ImageGalleryDto> getAllImages() {
        return ResponseEntity.ok().body(new ImageGalleryDto(imageService.listImages()));
    }

    private boolean isFileValid(MultipartFile file) {
        return file == null || file.isEmpty();
    }

    private boolean isImageIdValid(String imageId) {
        return imageId == null || imageId.length() < 36 || imageId.length() > 50;
    }

    private boolean isUserIdValid(String userId) {
        return userId != null && userId.length() != 36;
    }

    private ResponseEntity<ImageDto> handleImageResponse(ImageResult result) {
        return switch (result) {
            case ImageResult.Success success -> ResponseEntity.ok().body(success.imageDto());
            case ImageResult.Failure _ -> ResponseEntity.badRequest().build();
        };
    }

}