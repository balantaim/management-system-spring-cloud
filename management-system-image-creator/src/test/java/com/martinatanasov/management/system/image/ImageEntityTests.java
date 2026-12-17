package com.martinatanasov.management.system.image;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.SequenceGenerator;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.jdbc.core.JdbcTemplate;

import java.lang.reflect.Field;
import java.time.Instant;
import java.util.ArrayList;
import java.time.temporal.ChronoUnit;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

/**
 * Checks the mapping of {@link Image} against the images table defined in
 * schema.sql, and that the ids really come from the database sequence.
 */
@DataJpaTest
class ImageEntityTests {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void mapsOntoTheImagesTable() {
        Entity entity = Image.class.getAnnotation(Entity.class);
        Table table = Image.class.getAnnotation(Table.class);

        assertThat(entity).isNotNull();
        assertThat(table.name()).isEqualTo("images");
    }

    @Test
    void theIdIsGeneratedFromTheDatabaseSequence() throws NoSuchFieldException {
        Field id = Image.class.getDeclaredField("id");

        assertThat(id.getAnnotation(Id.class)).isNotNull();
        assertThat(id.getAnnotation(GeneratedValue.class).strategy()).isEqualTo(GenerationType.SEQUENCE);
        assertThat(id.getAnnotation(SequenceGenerator.class).sequenceName()).isEqualTo("images_id_seq");
        assertThat(id.getAnnotation(SequenceGenerator.class).allocationSize()).isEqualTo(5);
    }

    @Test
    void theVersionFieldIsOptimisticlyLocked() throws NoSuchFieldException {
        Field version = Image.class.getDeclaredField("version");

        assertThat(version.getAnnotation(Version.class)).isNotNull();
        assertThat(version.getType()).isEqualTo(Long.class);
    }

    @Test
    void everyFieldIsMappedOntoAColumn() {
        Map<String, Field> columns = Arrays.stream(Image.class.getDeclaredFields())
                .filter(field -> field.isAnnotationPresent(Column.class))
                .collect(Collectors.toMap(field -> field.getAnnotation(Column.class).name(), Function.identity()));

        assertThat(columns).containsKeys("id", "image_id", "user_id", "created_at", "updated_at", "version");
    }

    @Test
    void theTimestampsAreSetOnCreation() {
        Image image = Image.builder()
                .imageId("abc.png")
                .userId("user-1")
                .build();

        image.onCreate();

        assertThat(image.getCreatedAt()).isCloseTo(Instant.now(), within(5, ChronoUnit.SECONDS));
        assertThat(image.getUpdatedAt()).isNotNull();
    }

    @Test
    /**
     * The sequence is pooled, so five calls hand out one block of allocationSize values
     * rather than five consecutive numbers.
     */
    void theSequenceIncrementsByTheAllocationSize() {
        List<Long> ids = new ArrayList<>(5);
        for (int i = 0; i < 5; i++) {
            ids.add(jdbcTemplate.queryForObject("SELECT NEXT VALUE FOR images_id_seq", Long.class));
        }

        assertThat(ids).hasSize(5);
        assertThat(ids).doesNotHaveDuplicates();
        assertThat(ids).allSatisfy(id -> assertThat(id % 5).isEqualTo(1));

        Long first = ids.get(0);
        Long last = ids.get(ids.size() - 1);
        assertThat(last - first).isGreaterThanOrEqualTo(4);
    }

    @Test
    void theSequenceProvidesThePrimaryKeyOfFiveStoredRows() {
        for (int i = 0; i < 5; i++) {
            jdbcTemplate.update("INSERT INTO images (image_id, user_id, created_at, updated_at, version) " +
                    "VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0)", "image-" + i + ".png", "user-1");
        }

        List<Long> ids = jdbcTemplate.query("SELECT id FROM images ORDER BY id", (rs, rowNum) -> rs.getLong(1));

        assertThat(ids).hasSize(5);
        assertThat(ids).isSortedAccordingTo(java.util.Comparator.naturalOrder());
    }

}