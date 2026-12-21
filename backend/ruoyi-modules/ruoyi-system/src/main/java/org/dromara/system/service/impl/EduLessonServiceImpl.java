package org.dromara.system.service.impl;

import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import lombok.RequiredArgsConstructor;
import org.dromara.common.core.domain.PageResult;
import org.dromara.common.core.utils.MapstructUtils;
import org.dromara.common.mybatis.core.page.PageQuery;
import org.dromara.common.mybatis.core.query.QueryBuilder;
import org.dromara.system.domain.EduLesson;
import org.dromara.system.domain.bo.EduLessonBo;
import org.dromara.system.domain.vo.EduLessonVo;
import org.dromara.system.mapper.EduLessonMapper;
import org.dromara.system.service.IEduLessonService;
import org.springframework.stereotype.Service;

import java.util.List;

/** 课例目录与发布服务。 */
@RequiredArgsConstructor
@Service
public class EduLessonServiceImpl implements IEduLessonService {

    private final EduLessonMapper lessonMapper;

    @Override
    public List<EduLessonVo> queryPublished() {
        return lessonMapper.selectVoList(QueryBuilder.lambda(EduLesson.class)
            .eq(EduLesson::getPublished, true)
            .orderByAsc(EduLesson::getLessonId).build());
    }

    @Override
    public PageResult<EduLessonVo> queryPageList(PageQuery pageQuery) {
        Page<EduLessonVo> page = lessonMapper.selectVoPage(pageQuery.build(),
            QueryBuilder.lambda(EduLesson.class).orderByAsc(EduLesson::getLessonId).build());
        return PageResult.build(page.getRecords(), page.getTotal());
    }

    @Override
    public boolean updateByBo(EduLessonBo bo) {
        EduLesson lesson = MapstructUtils.convert(bo, EduLesson.class);
        return lessonMapper.updateById(lesson) > 0;
    }
}
