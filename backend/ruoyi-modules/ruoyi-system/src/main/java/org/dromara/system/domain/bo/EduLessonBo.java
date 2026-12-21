package org.dromara.system.domain.bo;

import io.github.linpeilie.annotations.AutoMapper;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;
import org.dromara.common.core.xss.Xss;
import org.dromara.system.domain.EduLesson;

import java.io.Serial;
import java.io.Serializable;

/** 允许教师编辑的内容，场景及学科由开发者与模型配套维护。 */
@Data
@AutoMapper(target = EduLesson.class, reverseConvertGenerate = false)
public class EduLessonBo implements Serializable {

    @Serial
    private static final long serialVersionUID = 1L;

    /** 课例编号 */
    @NotNull
    private Long lessonId;

    /** 课例标题 */
    @Xss
    @NotBlank
    @Size(max = 50)
    private String title;

    /** 教材参考 */
    @Xss
    @NotBlank
    @Size(max = 64)
    private String book;

    /** 导学问题 */
    @Xss
    @NotBlank
    @Size(max = 180)
    private String summary;

    /** 是否公开展示 */
    @NotNull
    private Boolean published;

}
