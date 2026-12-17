package com.martinatanasov.management.system.file;

import com.martinatanasov.management.system.image.UnsupportedImageTypeException;
import com.martinatanasov.management.system.image.ImageFormat;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Stream;

/**
 * Stores image bytes on the filesystem. Every stored image gets a UUID based file name:
 * {uuid}.{extension}
 */
@Service
public class FileService {

    private final Path storageDir;
    private final Map<String, Path> index = new ConcurrentHashMap<>();

    public FileService(@Value("${image.storage.dir}") String storageDir) {
        if (storageDir == null || storageDir.isEmpty()) {
            throw new RuntimeException("File directory path is not set in application environment: image.storage.dir");
        }
        this.storageDir = Path.of(storageDir);
        try {
            Files.createDirectories(this.storageDir);
        } catch (IOException e) {
            throw new UncheckedIOException("Cannot create image storage directory: " + this.storageDir, e);
        }
    }

    public Path store(byte[] data, ImageFormat format) {
        String filename = UUID.randomUUID() + "." + format.extension();
        Path target = storageDir.resolve(filename);
        try {
            Files.write(target, data);
        } catch (IOException e) {
            throw new UncheckedIOException("Cannot store image " + filename, e);
        }
        index.put(filename, target);
        return target;
    }

    /**
     * Replaces the content of an existing image, keeps the UUID based file name.
     */
    private Path replace(String imageId, byte[] data, ImageFormat format) {
        if (resolve(imageId) == null) {
            throw new UnsupportedImageTypeException("Image not found: " + imageId);
        }
        Path target = storageDir.resolve(imageId);
        try {
            Files.write(target, data, StandardOpenOption.CREATE, StandardOpenOption.TRUNCATE_EXISTING);
        } catch (IOException e) {
            throw new UncheckedIOException("Cannot update image " + imageId, e);
        }
        return target;
    }

    public Path resolve(String imageId) {
        if (imageId == null || imageId.isBlank()) {
            throw new UnsupportedImageTypeException("Image id must not be empty");
        }
        Path path = index.get(imageId);
        if (path == null) {
            path = storageDir.resolve(imageId);
            if (!Files.isRegularFile(path)) {
                return null;
            }
        }
        return path;
    }

    public byte[] read(String imageId) {
        Path path = resolve(imageId);
        if (path == null) {
            throw new UnsupportedImageTypeException("Image not found: " + imageId);
        }
        try {
            return Files.readAllBytes(path);
        } catch (IOException e) {
            throw new UncheckedIOException("Cannot read image " + imageId, e);
        }
    }

    public boolean delete(String imageId) {
        Path path = resolve(imageId);
        if (path == null) {
            return false;
        }
        try {
            Files.delete(path);
        } catch (IOException e) {
            throw new UncheckedIOException("Cannot delete image " + imageId, e);
        }
        index.remove(imageId);
        return true;
    }

    public List<Path> list() {
        try (Stream<Path> files = Files.list(storageDir)) {
            return files
                    .filter(Files::isRegularFile)
                    .sorted(Comparator.comparing(Path::getFileName))
                    .toList();
        } catch (IOException e) {
            throw new UncheckedIOException("Cannot list stored images", e);
        }
    }

}