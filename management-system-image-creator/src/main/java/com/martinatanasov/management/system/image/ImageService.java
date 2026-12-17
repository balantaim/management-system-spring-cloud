package com.martinatanasov.management.system.image;

import java.util.List;

public interface ImageService {

    /**
     * Validates the uploaded image, stores it under a UUID based file name and
     * consumes one rate-limit token for the user.
     */
    ImageResult saveImage(String userId, String originalFilename, byte[] data);

    /**
     * Converts a stored image to one of the supported formats (jpg, png, webp, gif, bmp)
     * and stores it under a new UUID based file name. Consumes one rate-limit token.
     */
    ImageResult convertImage(String userId, String imageId, String targetFormat);

    byte[] getImage(String imageId);

    void deleteImage(String imageId);

    List<String> listImages();

}